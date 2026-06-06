# summary_routes.py
from flask import Blueprint, request, jsonify
from db import db, SteelSetting, SteelMonthlyPlanningData
from datetime import datetime

summary_bp = Blueprint('summary_bp', __name__)

@summary_bp.route('/get_dashboard_summary', methods=['GET'])
def get_dashboard_summary():
    month_name = request.args.get('month')
    year_str = request.args.get('year')
    search_term = f"{month_name} {year_str}"
    
    # 1. Fetch saved records from the database
    saved_records = SteelMonthlyPlanningData.query.filter_by(month_year=search_term).all()

    # 2. If records exist, calculate the exact SUM of the saved records
    if saved_records:
        totals = {
            "heats": {"nof": 0.0, "e2": 0.0, "e3": 0.0, "tot": 0.0},
            "prod": {"nof": 0.0, "e2": 0.0, "e3": 0.0, "tot": 0.0},
            "hm": {"nof": 0.0, "e2": 0.0, "e3": 0.0, "tot": 0.0},
            "dri": {"nof": 0.0, "e2": 0.0, "e3": 0.0, "tot": 0.0},
            "charge": {"nof": 0.0, "e2": 0.0, "e3": 0.0, "tot": 0.0}
        }
        
        for r in saved_records:
            # Match exact saved database properties for Heats
            h_nof = float(r.n_heat_nof or 0)
            h_e2 = float(r.n_heat_eaf2 or 0)
            h_e3 = float(r.n_heat_eaf3 or 0)
            
            totals["heats"]["nof"] += h_nof
            totals["heats"]["e2"] += h_e2
            totals["heats"]["e3"] += h_e3
            totals["heats"]["tot"] += (h_nof + h_e2 + h_e3)
            
            # Match exact saved database properties for Steel Production
            prod_nof = float(r.steel_pr_nof or 0)
            prod_e2 = float(r.steel_pr_eaf2 or 0)
            prod_e3 = float(r.steel_pr_eaf3 or 0)

            totals["prod"]["nof"] += prod_nof
            totals["prod"]["e2"] += prod_e2
            totals["prod"]["e3"] += prod_e3
            totals["prod"]["tot"] += (prod_nof + prod_e2 + prod_e3)
            
            # Match remaining parameters dynamically from row data
            totals["hm"]["nof"] += float(r.hm_req_nof or 0)
            totals["hm"]["e2"] += float(r.hm_req_eaf2 or 0)
            totals["hm"]["e3"] += float(r.hm_req_eaf3 or 0)
            totals["hm"]["tot"] += float(r.hm_req_total or 0)
            
            totals["dri"]["nof"] += float(r.dri_req_nof or 0)
            totals["dri"]["e2"] += float(r.dri_req_eaf2 or 0)
            totals["dri"]["e3"] += float(r.dri_req_eaf3 or 0)
            totals["dri"]["tot"] += float(r.dri_req_total or 0)
            
            totals["charge"]["nof"] += float(r.charge_nof or 0)
            totals["charge"]["e2"] += float(r.charge_eaf2 or 0)
            totals["charge"]["e3"] += float(r.charge_eaf3 or 0)
            totals["charge"]["tot"] += float(r.charge_total or 0)
            
        return jsonify(totals)

    # 3. Fallback if no records exist
    return jsonify({"error": "No saved planning data found for this month."}), 404