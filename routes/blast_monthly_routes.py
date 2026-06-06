from flask import Blueprint, request, jsonify
from db import db, BFMonthlyPlanningData, SteelMonthlyPlanningData
from datetime import datetime

blast_monthly_bp = Blueprint('blast_monthly_bp', __name__)

@blast_monthly_bp.route('/get_blast_monthly_plan', methods=['GET'])
def get_blast_monthly_plan():
    month_name = request.args.get('month') 
    year_str = request.args.get('year')    
    
    if not month_name or not year_str:
        return jsonify({"error": "Month and Year are required"}), 400

    month_year_search = f"{month_name} {year_str}"
    
    query = db.session.query(
        SteelMonthlyPlanningData, 
        BFMonthlyPlanningData
    ).outerjoin(
        BFMonthlyPlanningData, 
        SteelMonthlyPlanningData.planning_date == BFMonthlyPlanningData.planning_date
    ).filter(SteelMonthlyPlanningData.month_year == month_year_search).order_by(SteelMonthlyPlanningData.planning_date)

    records = query.all()
    
    if not records:
        return jsonify({"error": f"No Steel Planning found for {month_year_search}"}), 404

    results = []
    for steel, bf in records:
        results.append({
            "date": steel.planning_date.strftime('%d-%m-%Y'),
            "bf1_status": bf.bf1_status if bf else "Normal",
            "bf1_cap": float(bf.bf1_capacity) if bf else 2700.0,  
            "bf1_pig": float(bf.bf1_pig_casting) if bf else 0.0,
            
            # --- ADDED TO LOAD DATA FROM DATABASE ---
            "sms2_transfer": float(bf.sms2_transfer) if (bf and bf.sms2_transfer is not None) else 0.0,
            
            "bf2_status": bf.bf2_status if bf else "Normal",
            "bf2_cap": float(bf.bf2_capacity) if bf else 4500.0,  
            "bf2_pig": float(bf.bf2_pig_casting) if bf else 0.0,
            
            # --- ADDED TO LOAD DATA FROM DATABASE ---
            "sms3_transfer": float(bf.sms3_transfer) if (bf and bf.sms3_transfer is not None) else 0.0,
            
            "hm_nof": float(steel.hm_req_nof),
            "hm_eaf2": float(steel.hm_req_eaf2),
            "hm_eaf3": float(steel.hm_req_eaf3),
            "hm_total": float(steel.hm_req_total)
        })

    return jsonify(results)

@blast_monthly_bp.route('/save_blast_monthly_batch', methods=['POST'])
def save_blast_monthly_batch():
    data = request.json
    days = data.get('days', [])

    for d in days:
        p_date = datetime.strptime(d['date'], '%d-%m-%Y').date()
        record = BFMonthlyPlanningData.query.filter_by(planning_date=p_date).first()
        
        if not record:
            record = BFMonthlyPlanningData(planning_date=p_date)
            db.session.add(record)
        
        record.bf1_status = d['bf1_status']
        record.bf1_capacity = d['bf1_cap']
        record.bf1_pig_casting = d['bf1_pig']
        
        # --- ADDED TO SAVE INTO DATABASE ---
        record.sms2_transfer = d['sms2_transfer']
        
        record.bf2_status = d['bf2_status']
        record.bf2_capacity = d['bf2_cap']
        record.bf2_pig_casting = d['bf2_pig']
        
        # --- ADDED TO SAVE INTO DATABASE ---
        record.sms3_transfer = d['sms3_transfer']
        
        record.total_production = d['total_prod']
        record.bf_combined_total = d['bf_combined']
        record.pig_combined_total = d['pig_combined']

    db.session.commit()
    return jsonify({"success": True, "message": "Blast Furnace Plan Saved"})