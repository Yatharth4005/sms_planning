from flask import Blueprint, request, jsonify
from db import db, DriMonthlyProdPlan

dri_prod_month_plan_bp = Blueprint('dri_prod_month_plan_bp', __name__)

@dri_prod_month_plan_bp.route('/get_dri_prod_month_plan', methods=['GET'])
def get_dri_prod_month_plan():
    fy = request.args.get('financial_year', '2026 - 2027')
    target_type = request.args.get('target_type', 'OSP')
    
    records = DriMonthlyProdPlan.query.filter_by(financial_year=fy, target_type=target_type).all()
    
    result = []
    for r in records:
        result.append({
            'kiln_no': r.kiln_no,
            'data': [float(r.apr), float(r.may), float(r.jun), float(r.jul), float(r.aug), float(r.sep), 
                     float(r.oct), float(r.nov), float(r.dec), float(r.jan), float(r.feb), float(r.mar)]
        })
        
    return jsonify(result)

@dri_prod_month_plan_bp.route('/save_dri_prod_month_plan', methods=['POST'])
def save_dri_prod_month_plan():
    data = request.json
    fy = data.get('financialYear')
    target_type = data.get('targetType')
    rows = data.get('rows') # Array of {kiln_no: 1, data: [val1, val2...]}

    try:
        for row in rows:
            kiln_no = row['kiln_no']
            vals = row['data']
            
            # Check if record exists
            record = DriMonthlyProdPlan.query.filter_by(financial_year=fy, target_type=target_type, kiln_no=kiln_no).first()
            
            if not record:
                record = DriMonthlyProdPlan(financial_year=fy, target_type=target_type, kiln_no=kiln_no)
                db.session.add(record)
                
            # Update 12 months
            record.apr = vals[0]
            record.may = vals[1]
            record.jun = vals[2]
            record.jul = vals[3]
            record.aug = vals[4]
            record.sep = vals[5]
            record.oct = vals[6]
            record.nov = vals[7]
            record.dec = vals[8]
            record.jan = vals[9]
            record.feb = vals[10]
            record.mar = vals[11]

        db.session.commit()
        return jsonify({"status": "success", "message": f"{target_type} Monthly Plan saved to Database!"})
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500