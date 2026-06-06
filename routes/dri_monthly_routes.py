from flask import Blueprint, request, jsonify
from db import db, DriMonthly, SteelMonthlyPlanningData
import calendar
from datetime import datetime

dri_monthly_bp = Blueprint('dri_monthly_bp', __name__)

@dri_monthly_bp.route('/get_dri_monthly_plan', methods=['GET'])
def get_dri_monthly_plan():
    month_name = request.args.get('month')
    year_str = request.args.get('year')
    
    if not month_name or not year_str:
        return jsonify({"error": "Month and Year are required"}), 400

    try:
        month_num = list(calendar.month_name).index(month_name)
        num_days = calendar.monthrange(int(year_str), month_num)[1]
    except ValueError:
        return jsonify({"error": "Invalid month or year"}), 400

    # 1. Fetch live requirement data from Steel Planning
    search_term = f"{month_name} {year_str}"
    steel_records = SteelMonthlyPlanningData.query.filter_by(month_year=search_term).all()
    steel_dict = {str(rec.planning_date): rec for rec in steel_records}

    # 2. Fetch existing saved DRI records
    dri_records = DriMonthly.query.filter_by(month_name=month_name, financial_year=year_str).all()
    dri_dict = {str(rec.planning_date): rec for rec in dri_records}

    results = []
    for day in range(1, num_days + 1):
        date_obj = datetime.strptime(f"{year_str}-{month_num:02d}-{day:02d}", '%Y-%m-%d').date()
        date_str = str(date_obj)
        
        steel_req = steel_dict.get(date_str)
        saved_dri = dri_dict.get(date_str)

        results.append({
            "date": date_obj.strftime('%d-%m-%Y'),
            "u1": {
                "shutdown": saved_dri.dri1_shutdown if saved_dri else "",
                "k1": float(saved_dri.dri1_k1) if saved_dri else 350.0,
                "k2": float(saved_dri.dri1_k2) if saved_dri else 350.0,
                "k3": float(saved_dri.dri1_k3) if saved_dri else 350.0,
                "k4": float(saved_dri.dri1_k4) if saved_dri else 350.0,
                "k5": float(saved_dri.dri1_k5) if saved_dri else 350.0,
                "k6": float(saved_dri.dri1_k6) if saved_dri else 350.0,
                "total": float(saved_dri.dri1_total) if saved_dri else 2100.0
            },
            "u2": {
                "shutdown": saved_dri.dri2_shutdown if saved_dri else "",
                "k7": float(saved_dri.dri2_k7) if saved_dri else 500.0,
                "k8": float(saved_dri.dri2_k8) if saved_dri else 500.0,
                "k9": float(saved_dri.dri2_k9) if saved_dri else 500.0,
                "k10": float(saved_dri.dri2_k10) if saved_dri else 500.0,
                "total": float(saved_dri.dri2_total) if saved_dri else 2000.0
            },
            # LIVE FETCH from Steel Planning
            "lumps": {
                "nof": float(steel_req.dri_req_nof) if steel_req else 0.0,
                "eaf2": float(steel_req.dri_req_eaf2) if steel_req else 0.0,
                "eaf3": float(steel_req.dri_req_eaf3) if steel_req else 0.0,
                "total": float(steel_req.dri_req_total) if steel_req else 0.0
            }
        })

    return jsonify(results)

@dri_monthly_bp.route('/save_dri_monthly_batch', methods=['POST'])
def save_dri_monthly_batch():
    data = request.json
    days = data.get('days', [])
    fin_year = data.get('financial_year')
    month = data.get('month_name')

    for d in days:
        p_date = datetime.strptime(d['date'], '%d-%m-%Y').date()
        record = DriMonthly.query.filter_by(planning_date=p_date).first()
        
        if not record:
            record = DriMonthly(planning_date=p_date, financial_year=fin_year, month_name=month)
            db.session.add(record)
        
        # Unit 1
        record.dri1_shutdown = d['u1']['shutdown']
        record.dri1_k1, record.dri1_k2, record.dri1_k3 = d['u1']['k1'], d['u1']['k2'], d['u1']['k3']
        record.dri1_k4, record.dri1_k5, record.dri1_k6 = d['u1']['k4'], d['u1']['k5'], d['u1']['k6']
        record.dri1_total = d['u1']['total']

        # Unit 2
        record.dri2_shutdown = d['u2']['shutdown']
        record.dri2_k7, record.dri2_k8 = d['u2']['k7'], d['u2']['k8']
        record.dri2_k9, record.dri2_k10 = d['u2']['k9'], d['u2']['k10']
        record.dri2_total = d['u2']['total']

        # Save Requirement Snapshot
        record.lumps_nof = d['lumps']['nof']
        record.lumps_eaf_ii = d['lumps']['eaf2']
        record.lumps_eaf_iii = d['lumps']['eaf3']
        record.lumps_total = d['lumps']['total']

    db.session.commit()
    return jsonify({"success": True, "message": "DRI Planning saved successfully"})