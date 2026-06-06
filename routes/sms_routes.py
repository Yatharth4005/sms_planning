from flask import Blueprint, jsonify
from db import SMSPlanning, PlanningMaster
from datetime import datetime

sms_bp = Blueprint('sms_api', __name__)

@sms_bp.route('/api/get_sms/<date>', methods=['GET'])
def get_sms(date):
    plan_date = datetime.strptime(date, '%Y-%m-%d').date()
    master = PlanningMaster.query.filter_by(planning_date=plan_date).first()
    if not master: return jsonify([])
    
    results = SMSPlanning.query.filter_by(planning_id=master.id).all()
    return jsonify([{"furnace": r.furnace_code, "steel": r.steel_qty, "hm": r.hm_qty, "dri": r.dri_qty} for r in results])