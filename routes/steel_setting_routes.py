from flask import Blueprint, request, jsonify
from db import db, SteelSetting

steel_setting_bp = Blueprint('steel_setting_bp', __name__)

@steel_setting_bp.route('/get_steel_settings', methods=['GET'])
def get_steel_settings():
    settings = SteelSetting.query.order_by(SteelSetting.id.asc()).all()
    result = []
    for s in settings:
        result.append({
            "db_id": s.id,
            "shop": s.shop_name,
            "month": s.planning_month_year,
            "planning": [s.norm_plan_nof, s.norm_plan_eaf2, s.norm_plan_eaf3, s.norm_plan_total],
            "ebt": [s.ebt_nof, s.ebt_eaf2, s.ebt_eaf3],
            "shell": [s.shl_nof, s.shl_eaf2, s.shl_eaf3],
            "size": [float(s.h_size_nof), float(s.h_size_eaf2), float(s.h_size_eaf3)],
            "hm": [float(s.hm_nof), float(s.hm_eaf2), float(s.hm_eaf3)],
            
            # Formats your model total_charge attributes into an array for the JavaScript client
            "total_charge": [float(s.total_charge_nof or 0), float(s.total_charge_eaf2 or 0), float(s.total_charge_eaf3 or 0)],
            
            "yield": [float(s.yield_nof), float(s.yield_eaf2), float(s.yield_eaf3)],
            "buckets": [s.buckets_nof, s.buckets_eaf2, s.buckets_eaf3]
        })
    return jsonify(result)

@steel_setting_bp.route('/save_steel_setting', methods=['POST'])
def save_steel_setting():
    data = request.json
    db_id = data.get('db_id')

    if db_id and str(db_id).isdigit():
        setting = SteelSetting.query.get(db_id)
    else:
        setting = SteelSetting()

    setting.shop_name = data['shop']
    setting.planning_month_year = data['month']
    
    # Mapping data matrices from incoming request JSON variables
    setting.norm_plan_nof, setting.norm_plan_eaf2, setting.norm_plan_eaf3, setting.norm_plan_total = data['planning']
    setting.ebt_nof, setting.ebt_eaf2, setting.ebt_eaf3 = data['ebt']
    setting.shl_nof, setting.shl_eaf2, setting.shl_eaf3 = data['shell']
    setting.h_size_nof, setting.h_size_eaf2, setting.h_size_eaf3 = data['size']
    setting.hm_nof, setting.hm_eaf2, setting.hm_eaf3 = data['hm']
    
    # CHANGED: Map total_charge array payload to your database model attributes instead of the missing 'dri' column
    setting.total_charge_nof, setting.total_charge_eaf2, setting.total_charge_eaf3 = data['total_charge']
    
    setting.yield_nof, setting.yield_eaf2, setting.yield_eaf3 = data['yield']
    setting.buckets_nof, setting.buckets_eaf2, setting.buckets_eaf3 = data['buckets']

    if not db_id:
        db.session.add(setting)
    
    db.session.commit()
    return jsonify({"success": True, "db_id": setting.id})

@steel_setting_bp.route('/delete_steel_setting/<int:id>', methods=['DELETE'])
def delete_steel_setting(id):
    setting = SteelSetting.query.get(id)
    if setting:
        db.session.delete(setting)
        db.session.commit()
        return jsonify({"success": True})
    return jsonify({"success": False}), 404