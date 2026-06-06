from flask import Blueprint, render_template, request, jsonify
from db import db, PlanningMaster, CasterPlanning, SteelMonthlyPlanningData
from sqlalchemy import func, extract
from datetime import datetime
import calendar

sms_dashboard_bp = Blueprint('sms_dashboard', __name__)

@sms_dashboard_bp.route('/sms_dashboard')
def render_dashboard():
    return render_template('sms_dashboard.html')

@sms_dashboard_bp.route('/api/sms_dashboard/aggregated_metrics', methods=['GET'])
def get_aggregated_dashboard_metrics():
    try:
        month_index = request.args.get('month')
        year_str = request.args.get('year')
        
        # Robust default handler fallbacks if queries are unpopulated
        if not month_index or not year_str:
            now = datetime.now()
            month_num = now.month
            year = now.year
        else:
            month_num = int(month_index)
            year = int(year_str)
            
        month_name = calendar.month_name[month_num]
        search_term = f"{month_name} {year}"

        # 1. Fetch Summary Totals from Steel Production Data
        saved_records = SteelMonthlyPlanningData.query.filter_by(month_year=search_term).all()
        
        totals = {
            "heats": {"nof": 0, "eaf2": 0, "eaf3": 0, "total": 0},
            "production": {"nof": 0, "eaf2": 0, "eaf3": 0, "total": 0},
            "hm_requirement": {"nof": 0, "eaf2": 0, "eaf3": 0, "total": 0},
            "dri_requirement": {"nof": 0, "eaf2": 0, "eaf3": 0, "total": 0},
            "total_charge": {"nof": 0, "eaf2": 0, "eaf3": 0, "total": 0}
        }
        
        conditions_distribution = {"Normal": 0, "EBT Change": 0, "Shell Change": 0}
        daily_trend_data = []

        if saved_records:
            for r in saved_records:
                totals["heats"]["nof"] += (r.n_heat_nof or 0)
                totals["heats"]["eaf2"] += (r.n_heat_eaf2 or 0)
                totals["heats"]["eaf3"] += (r.n_heat_eaf3 or 0)
                totals["heats"]["total"] += (r.n_heat_total or 0)
                
                totals["production"]["nof"] += (r.steel_pr_nof or 0)
                totals["production"]["eaf2"] += (r.steel_pr_eaf2 or 0)
                totals["production"]["eaf3"] += (r.steel_pr_eaf3 or 0)
                totals["production"]["total"] += (r.steel_pr_total or 0)
                
                totals["hm_requirement"]["nof"] += (r.hm_req_nof or 0)
                totals["hm_requirement"]["eaf2"] += (r.hm_req_eaf2 or 0)
                totals["hm_requirement"]["eaf3"] += (r.hm_req_eaf3 or 0)
                totals["hm_requirement"]["total"] += (r.hm_req_total or 0)
                
                totals["dri_requirement"]["nof"] += (r.dri_req_nof or 0)
                totals["dri_requirement"]["eaf2"] += (r.dri_req_eaf2 or 0)
                totals["dri_requirement"]["eaf3"] += (r.dri_req_eaf3 or 0)
                totals["dri_requirement"]["total"] += (r.dri_req_total or 0)
                
                totals["total_charge"]["nof"] += (r.charge_nof or 0)
                totals["total_charge"]["eaf2"] += (r.charge_eaf2 or 0)
                totals["total_charge"]["eaf3"] += (r.charge_total or 0)
                totals["total_charge"]["total"] += (r.charge_total or 0)

                for c in [r.cond_nof, r.cond_eaf2, r.cond_eaf3]:
                    if c in conditions_distribution:
                        conditions_distribution[c] += 1
                        
                daily_trend_data.append({
                    "date": r.planning_date.strftime('%Y-%m-%d'),
                    "nof_prod": r.steel_pr_nof or 0,
                    "eaf2_prod": r.steel_pr_eaf2 or 0,
                    "eaf3_prod": r.steel_pr_eaf3 or 0,
                    "total_prod": r.steel_pr_total or 0
                })
        else:
            # Fallback mockup arrays so the dashboard handles empty database scenarios cleanly
            for d in range(1, 16):
                daily_trend_data.append({
                    "date": f"{year}-{month_num:02d}-{d:02d}",
                    "nof_prod": 0, "eaf2_prod": 0, "eaf3_prod": 0, "total_prod": 0
                })

        daily_trend_data.sort(key=lambda x: x['date'])

        # 2. Extract Caster Actuals vs Plans Metric Analytics
        caster_data = db.session.query(
            CasterPlanning.production_unit,
            CasterPlanning.caster_type,
            func.sum(CasterPlanning.plan_qty).label('plan'),
            func.sum(CasterPlanning.actual_qty).label('actual'),
            func.sum(CasterPlanning.shutdown_hrs).label('shutdown')
        ).join(PlanningMaster, PlanningMaster.id == CasterPlanning.planning_id) \
         .filter(extract('month', PlanningMaster.planning_date) == month_num) \
         .filter(extract('year', PlanningMaster.planning_date) == year) \
         .group_by(CasterPlanning.production_unit, CasterPlanning.caster_type).all()

        caster_summary = []
        total_shutdown_hours = 0.0
        total_plan_qty = 0.0
        total_actual_qty = 0.0

        for row in caster_data:
            sh = float(row.shutdown or 0)
            p_q = float(row.plan or 0)
            a_q = float(row.actual or 0)
            total_shutdown_hours += sh
            total_plan_qty += p_q
            total_actual_qty += a_q
            
            caster_summary.append({
                "unit": row.production_unit,
                "type": row.caster_type,
                "plan": p_q,
                "actual": a_q,
                "shutdown_hrs": sh,
                "achievement_pct": round((a_q / p_q * 100), 1) if p_q > 0 else 0.0
            })

        # 3. Section Performance Mapping Breakdown
        section_data = db.session.query(
            CasterPlanning.section,
            func.sum(CasterPlanning.actual_qty).label('total_actual')
        ).join(PlanningMaster, PlanningMaster.id == CasterPlanning.planning_id) \
         .filter(extract('month', PlanningMaster.planning_date) == month_num) \
         .filter(extract('year', PlanningMaster.planning_date) == year) \
         .group_by(CasterPlanning.section).order_by(func.sum(CasterPlanning.actual_qty).desc()).all()

        sections_summary = [{"section": r.section or "Unknown", "actual": float(r.total_actual or 0)} for r in section_data]

        # 4. Generate Machine Learning style AI Insights and Forecast Cards
        num_days = calendar.monthrange(year, month_num)[1]
        days_passed = len(saved_records) if saved_records else 1
        avg_daily_production = totals["production"]["total"] / days_passed if days_passed > 0 else 0
        forecast_monthly_production = avg_daily_production * num_days
        
        estimated_loss = total_shutdown_hours * 25.5

        insights = []
        if avg_daily_production > 0:
            insights.append(f"SMS average daily liquid steel production is performing tracking at {round(avg_daily_production, 1)} MT/Day.")
        if total_shutdown_hours > 0:
            insights.append(f"Total downtime logged across casting units: {total_shutdown_hours} hrs, causing an estimated production shortfall of ~{round(estimated_loss, 0)} MT.")
        if conditions_distribution["Shell Change"] > 0:
            insights.append(f"Maintenance Flag: {conditions_distribution['Shell Change']} Shell Change configurations performed this month across operations execution cycles.")
        if total_plan_qty > 0:
            achievement_rate = (total_actual_qty / total_plan_qty) * 100
            insights.append(f"Caster Target fulfillment capability rate is validating tracking at {round(achievement_rate, 1)}% against plan constraints.")

        return jsonify({
            "status": "success",
            "totals": totals,
            "conditions_distribution": conditions_distribution,
            "daily_trends": daily_trend_data,
            "casters": caster_summary,
            "sections": sections_summary,
            "kpis": {
                "total_shutdown_hrs": total_shutdown_hours,
                "production_loss_estimate": round(estimated_loss, 1),
                "overall_achievement_pct": round((total_actual_qty / total_plan_qty * 100), 1) if total_plan_qty > 0 else 0.0,
                "forecast_month_end": round(forecast_monthly_production, 1),
                "run_rate_required": round((total_plan_qty - total_actual_qty) / max(1, (num_days - days_passed)), 1) if total_plan_qty > total_actual_qty else 0.0
            },
            "insights": insights
        })
        
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500