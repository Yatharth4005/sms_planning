from flask import Blueprint, request, jsonify
from datetime import datetime
from db import db, DriDeviation

dri_deviation_bp = Blueprint('dri_deviation_bp', __name__)

@dri_deviation_bp.route('/get_dri_deviation', methods=['GET'])
def get_dri_deviation():
    date_str = request.args.get('date')
    if not date_str:
        return jsonify([])
        
    ref_date = datetime.strptime(date_str, '%Y-%m-%d').date()
    records = DriDeviation.query.filter_by(ref_date=ref_date).all()
    
    result = []
    for r in records:
        result.append({
            'kiln_no': r.kiln_no,
            'camp_day': r.camp_day,
            'feed_rate': float(r.feed_rate or 0),
            'target_abp': float(r.target_abp or 0),
            'target_osp': float(r.target_osp or 0),
            'actual_prdn': float(r.actual_prdn or 0),
            'f_loss_min': r.f_loss_min,
            'avg_fe_m': float(r.avg_fe_m or 0),
            'reason': r.reason
        })
    return jsonify(result)

@dri_deviation_bp.route('/save_dri_deviation', methods=['POST'])
def save_dri_deviation():
    data = request.json
    date_str = data.get('date')
    rows = data.get('rows')
    
    ref_date = datetime.strptime(date_str, '%Y-%m-%d').date()

    try:
        for row in rows:
            kiln_no = row['kiln_no']
            record = DriDeviation.query.filter_by(ref_date=ref_date, kiln_no=kiln_no).first()
            
            if not record:
                record = DriDeviation(ref_date=ref_date, kiln_no=kiln_no)
                db.session.add(record)
                
            record.camp_day = row.get('camp_day', 0)
            record.feed_rate = row.get('feed_rate', 0)
            record.target_abp = row.get('target_abp', 0)
            record.target_osp = row.get('target_osp', 0)
            record.actual_prdn = row.get('actual_prdn', 0)
            record.f_loss_min = row.get('f_loss_min', 0)
            record.avg_fe_m = row.get('avg_fe_m', 0)
            record.reason = row.get('reason', "")

        db.session.commit()
        return jsonify({"status": "success", "message": "DRI Deviation data saved successfully!"})
    except Exception as e:
        db.session.rollback()
        return jsonify({"status": "error", "message": str(e)}), 500