from flask import Blueprint, request, jsonify
from datetime import datetime
from db import db, DriDailyPlan # Make sure db aur naya model import ho

dri_prod_daily_bp = Blueprint('dri_prod_daily_bp', __name__)

@dri_prod_daily_bp.route('/get_dri_prod_daily', methods=['GET'])
def get_dri_prod_daily():
    target_type = request.args.get('target_type', 'OSP')
    
    # Target type (ABP ya OSP) ke hisaab se data fetch karein
    records = DriDailyPlan.query.filter_by(target_type=target_type).all()
    
    result = []
    for r in records:
        result.append({
            'date': r.plan_date.strftime('%Y-%m-%d'),
            'k1': float(r.k1), 'k2': float(r.k2), 'k3': float(r.k3),
            'k4': float(r.k4), 'k5': float(r.k5), 'k6': float(r.k6),
            'k7': float(r.k7), 'k8': float(r.k8), 'k9': float(r.k9),
            'k10': float(r.k10), 'remarks': r.remarks
        })
        
    return jsonify(result)


@dri_prod_daily_bp.route('/save_dri_prod_daily', methods=['POST'])
def save_dri_prod_daily():
    data = request.json
    target_type = data.get('targetType')
    rows = data.get('rows')

    for row in rows:
        date_str = row['date']
        plan_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        
        # Check karein ki is date aur target_type ka record pehle se hai ya nahi
        record = DriDailyPlan.query.filter_by(plan_date=plan_date, target_type=target_type).first()
        
        if not record:
            record = DriDailyPlan(plan_date=plan_date, target_type=target_type)
            db.session.add(record)
            
        # Values update karein
        record.k1 = row.get('k1', 0)
        record.k2 = row.get('k2', 0)
        record.k3 = row.get('k3', 0)
        record.k4 = row.get('k4', 0)
        record.k5 = row.get('k5', 0)
        record.k6 = row.get('k6', 0)
        record.k7 = row.get('k7', 0)
        record.k8 = row.get('k8', 0)
        record.k9 = row.get('k9', 0)
        record.k10 = row.get('k10', 0)
        record.remarks = row.get('remarks', '')

    try:
        db.session.commit()
        return jsonify({'status': 'success', 'message': f'{target_type} Production Plan saved to Database!'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'status': 'error', 'message': str(e)}), 500