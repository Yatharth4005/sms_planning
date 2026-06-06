from flask import Blueprint, render_template, request, jsonify
from db import db, SectionMaster, CasterMonthPlan # Added CasterMonthPlan here
from sqlalchemy import func

caster_plan_bp = Blueprint('caster_plan', __name__)

@caster_plan_bp.route('/caster_monthly_plan')
def caster_monthly_plan():
    return render_template('caster_month_plan.html')

# --- NEW SAVE ROUTE ---
@caster_plan_bp.route('/api/save_caster_plan', methods=['POST'])
def save_caster_plan():
    data = request.get_json()
    fy = data.get('fy_year')
    month = data.get('plan_month')
    plan_data = data.get('plan_data')

    try:
        # Delete existing data for this month to update it
        db.session.query(CasterMonthPlan).filter_by(fy_year=fy, plan_month=month).delete()

        new_entries = []
        for shop in ['sms2', 'sms3']:
            for caster in ['billet', 'combi', 'slab']:
                rows = plan_data.get(shop, {}).get(caster, [])
                for idx, row in enumerate(rows):
                    # Only save rows that have a section or tonnage
                    if row.get('section') or (float(row.get('plan', 0)) > 0):
                        entry = CasterMonthPlan(
                            fy_year=fy, plan_month=month,
                            shop_type=shop, caster_type=caster,
                            sr_no=idx + 1,
                            section_name=row.get('section'),
                            grade_name=row.get('grade'),
                            customer_name=row.get('customer'),
                            plan_mt=float(row.get('plan', 0))
                        )
                        new_entries.append(entry)
        
        db.session.add_all(new_entries)
        db.session.commit()
        return jsonify({"status": "success"})
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500

# --- NEW LOAD ROUTE ---
@caster_plan_bp.route('/api/load_caster_plan', methods=['GET'])
def load_caster_plan():
    fy = request.args.get('fy')
    month = request.args.get('month')
    results = CasterMonthPlan.query.filter_by(fy_year=fy, plan_month=month).order_by(CasterMonthPlan.sr_no).all()

    # Reconstruct the currentPlan structure for the frontend
    plan_structure = {
        "sms2": {"billet": [], "combi": [], "slab": []},
        "sms3": {"billet": [], "combi": [], "slab": []}
    }

    for row in results:
        plan_structure[row.shop_type][row.caster_type].append({
            "section": row.section_name,
            "grade": row.grade_name,
            "customer": row.customer_name,
            "plan": row.plan_mt,
            "isEditing": False
        })
    return jsonify(plan_structure)

# --- KEEP YOUR EXISTING DROPDOWN ROUTES BELOW ---
@caster_plan_bp.route('/api/get_plan_sections')
def get_plan_sections():
    sms_raw = request.args.get('sms', '').strip().lower()
    caster_type = request.args.get('type', '').strip().lower()
    shop_name = "SMS II" if "2" in sms_raw else "SMS III"
    query = db.session.query(SectionMaster.size_description).filter(
        SectionMaster.shop == shop_name,
        SectionMaster.caster.ilike(f"%{caster_type}%")
    ).distinct().all()
    return jsonify([r[0] for r in query if r[0]])

@caster_plan_bp.route('/api/get_plan_grades')
def get_plan_grades():
    section = request.args.get('section', '').strip()
    query = db.session.query(SectionMaster.material_grade).filter(SectionMaster.size_description == section).distinct().all()
    return jsonify([r[0] for r in query if r[0]])