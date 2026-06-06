from flask import Blueprint, request, jsonify
from db import db, PlanningMaster, CasterPlanning
from sqlalchemy import extract, func  # Added func for aggregation
from datetime import datetime

monthly_bp = Blueprint('monthly_api', __name__)

@monthly_bp.route('/api/get_monthly_aggregated_data', methods=['GET'])
def get_monthly_data():
    try:
        month = int(request.args.get('month', datetime.now().month))
        year = int(request.args.get('year', datetime.now().year))

        results = db.session.query(
            PlanningMaster.planning_date,
            CasterPlanning.production_unit,
            CasterPlanning.caster_type,
            CasterPlanning.section,
            CasterPlanning.grade,
            CasterPlanning.plan_qty,
            CasterPlanning.actual_qty
        ).join(CasterPlanning, PlanningMaster.id == CasterPlanning.planning_id) \
         .filter(extract('month', PlanningMaster.planning_date) == month) \
         .filter(extract('year', PlanningMaster.planning_date) == year) \
         .order_by(PlanningMaster.planning_date.asc()) \
         .all()

        daily_map = {}
        for r in results:
            d_str = r.planning_date.strftime('%Y-%m-%d')
            if d_str not in daily_map:
                daily_map[d_str] = { "date": d_str, "rows": [] }
            
            daily_map[d_str]["rows"].append({
                "unit": r.production_unit,
                "type": r.caster_type.lower(),
                "section": r.section or "-",
                "grade": r.grade or "-",
                "plan": float(r.plan_qty or 0),
                "actual": float(r.actual_qty or 0)
            })

        return jsonify(list(daily_map.values()))
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

# Fixed Indentation: This now aligns perfectly with the first function
@monthly_bp.route('/api/get_section_analysis_data', methods=['GET'])
def get_section_analysis_data():
    try:
        year = int(request.args.get('year', datetime.now().year))
        
        # April (Year) to March (Year + 1)
        results = db.session.query(
            CasterPlanning.production_unit,
            CasterPlanning.caster_type,
            CasterPlanning.section,
            extract('month', PlanningMaster.planning_date).label('month'),
            func.sum(CasterPlanning.actual_qty).label('total_actual')
        ).join(CasterPlanning, PlanningMaster.id == CasterPlanning.planning_id) \
         .filter(PlanningMaster.planning_date >= f"{year}-04-01") \
         .filter(PlanningMaster.planning_date <= f"{year+1}-03-31") \
         .group_by(CasterPlanning.production_unit, CasterPlanning.caster_type, CasterPlanning.section, 'month') \
         .all()

        analysis_map = {}
        for r in results:
            unit = r.production_unit
            ctype = r.caster_type
            sec = r.section or "Unknown"
            
            if unit not in analysis_map: analysis_map[unit] = {}
            if ctype not in analysis_map[unit]: analysis_map[unit][ctype] = {}
            if sec not in analysis_map[unit][ctype]: 
                analysis_map[unit][ctype][sec] = {m: 0 for m in range(1, 13)}
            
            analysis_map[unit][ctype][sec][int(r.month)] = float(r.total_actual or 0)

        return jsonify(analysis_map)
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500