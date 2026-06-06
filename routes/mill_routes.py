from flask import Blueprint, jsonify
from db import db, CasterPlanning, PlanningMaster
from datetime import datetime

# Define the Blueprint for the Mill module
mill_bp = Blueprint('mill_api', __name__)

@mill_bp.route('/api/get_mill_requirements/<date>/<mill_type>', methods=['GET'])
def get_mill_requirements(date, mill_type):
    """
    Requirement 8: Fetches caster planning data grouped by section and grade.
    Requirement 5: Fetches data dynamically based on the selected date.
    """
    try:
        # 1. Parse the date and find the corresponding Planning ID
        plan_date = datetime.strptime(date, '%Y-%m-%d').date()
        master = PlanningMaster.query.filter_by(planning_date=plan_date).first()

        # If no planning exists for this date, return an empty list
        if not master:
            return jsonify([])

        # 2. Query the CasterPlanning table (Source of Truth)
        # We group by Section and Grade to show the Mill exactly what they need to produce
        results = db.session.query(
            CasterPlanning.section,
            CasterPlanning.grade,
            CasterPlanning.caster_type,
            db.func.sum(CasterPlanning.plan_qty).label('total_plan'),
            db.func.sum(CasterPlanning.actual_qty).label('total_actual')
        ).filter(
            CasterPlanning.planning_id == master.id,
            CasterPlanning.customer_type.ilike(f"%{mill_type}%") # e.g., 'Plate Mill'
        ).group_by(
            CasterPlanning.section, 
            CasterPlanning.grade,
            CasterPlanning.caster_type
        ).all()

        # 3. Format the results for the frontend JSON response
        mill_data = [
            {
                "section": r.section,
                "grade": r.grade,
                "caster_type": r.caster_type,
                "plan": r.total_plan,
                "actual": r.total_actual
            } for r in results
        ]

        return jsonify(mill_data)

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500