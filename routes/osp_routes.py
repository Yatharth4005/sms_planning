from flask import Blueprint, request, jsonify
from db import db, SteelSetting, SMSPlanning, PlanningMaster, OSPPlanningData 
import calendar
from datetime import datetime

osp_bp = Blueprint('osp_bp', __name__)

def get_h(cond, norm, ebt, shl):
    clean_cond = cond.replace("|M", "") if cond else ""
    if clean_cond == "EBT Change": return ebt
    if clean_cond == "Shell Change": return shl
    return norm

def calc_charge(steel, yield_val):
    if not yield_val or float(yield_val) == 0: return 0.0
    return round((steel / float(yield_val)) * 100, 2)

@osp_bp.route('/get_previous_month_state_osp', methods=['GET'])
def get_previous_month_state_osp():
    month_name = request.args.get('month')
    year_str = request.args.get('year')
    
    if not month_name or not year_str:
        return jsonify({"error": "Month and Year parameters missing"}), 400

    try:
        month_num = list(calendar.month_name).index(month_name)
    except ValueError:
        return jsonify({"error": "Invalid localized calendar indexing string"}), 400

    year_int = int(year_str)
    if month_num == 1:
        prev_month_num = 12
        prev_year = year_int - 1
    else:
        prev_month_num = month_num - 1
        prev_year = year_int

    prev_month_name = list(calendar.month_name)[prev_month_num]
    prev_search_term = f"OSP {prev_month_name} {prev_year}"
    
    records = OSPPlanningData.query.filter_by(month_year=prev_search_term).order_by(OSPPlanningData.planning_date).all()
    state = {"nof": {"cum": 0, "ebtCount": 0}, "e2": {"cum": 0}, "e3": {"cum": 0}}
    
    for r in records:
        cond_nof_clean = r.cond_nof.replace("|M", "") if r.cond_nof else ""
        if cond_nof_clean == "Shell Change":
            state["nof"]["cum"] = 0
            state["nof"]["ebtCount"] = 0
        elif cond_nof_clean == "EBT Change":
            state["nof"]["cum"] = 0
            state["nof"]["ebtCount"] = (state["nof"]["ebtCount"] + 1) % 4
        else:
            state["nof"]["cum"] += (float(r.heats_nof) if r.heats_nof else 0)
            
    return jsonify(state)

@osp_bp.route('/get_calculated_osp_plan', methods=['GET'])
def get_calculated_osp_plan():
    month_name = request.args.get('month')
    year_str = request.args.get('year')
    
    if not month_name or not year_str:
        return jsonify({"error": "Month and Year are required parameters."}), 400

    try:
        month_num = list(calendar.month_name).index(month_name)
        num_days = calendar.monthrange(int(year_str), month_num)[1]
    except ValueError:
        return jsonify({"error": "Invalid Target Range Exception"}), 400

    search_term = f"{month_name} {year_str}"
    osp_search_term = f"OSP {month_name} {year_str}"
    
    settings = SteelSetting.query.filter_by(planning_month_year=search_term).order_by(SteelSetting.id.desc()).first()
    if not settings:
        settings = SteelSetting.query.order_by(SteelSetting.id.desc()).first()
    if not settings:
        return jsonify({"error": "No baseline configurations exist in schema database module."}), 404

    saved_daily_records = OSPPlanningData.query.filter_by(month_year=osp_search_term).all()
    saved_dict = {str(rec.planning_date): rec for rec in saved_daily_records}

    results = []
    for day in range(1, num_days + 1):
        date_obj = datetime.strptime(f"{year_str}-{month_num:02d}-{day:02d}", '%Y-%m-%d').date()
        date_str_key = str(date_obj)
        record = saved_dict.get(date_str_key)
        
        # 1. Base Conditions
        c_n = request.args.get('cond_nof') or (record.cond_nof if record else "Normal")
        c_2 = request.args.get('cond_e2') or (record.cond_eaf2 if record else "Normal")
        c_3 = request.args.get('cond_e3') or (record.cond_eaf3 if record else "Normal")
     
        # 2. Heats
        req_h_n = request.args.get('h_nof')
        req_h_2 = request.args.get('h_e2')
        req_h_3 = request.args.get('h_e3')
        h_n = float(req_h_n) if req_h_n and req_h_n.strip() != '' else (float(record.heats_nof) if record else get_h(c_n, settings.norm_plan_nof, settings.ebt_nof, settings.shl_nof))
        h_2 = float(req_h_2) if req_h_2 and req_h_2.strip() != '' else (float(record.heats_eaf2) if record else get_h(c_2, settings.norm_plan_eaf2, settings.ebt_eaf2, settings.shl_eaf2))
        h_3 = float(req_h_3) if req_h_3 and req_h_3.strip() != '' else (float(record.heats_eaf3) if record else get_h(c_3, settings.norm_plan_eaf3, settings.ebt_eaf3, settings.shl_eaf3))

        # 3. Calculate Steel Production
        s_n = round(h_n * float(settings.h_size_nof), 2)
        s_2 = round(h_2 * float(settings.h_size_eaf2), 2)
        s_3 = round(h_3 * float(settings.h_size_eaf3), 2)

        # 4. Yield % (Checks URL -> DB -> Settings)
        req_y_n = request.args.get('y_nof')
        req_y_2 = request.args.get('y_e2')
        req_y_3 = request.args.get('y_e3')
        
        y_n = float(req_y_n) if req_y_n and req_y_n.strip() != '' else (float(record.yield_nof) if record and record.yield_nof else float(settings.yield_nof or 0))
        y_2 = float(req_y_2) if req_y_2 and req_y_2.strip() != '' else (float(record.yield_eaf2) if record and record.yield_eaf2 else float(settings.yield_eaf2 or 0))
        y_3 = float(req_y_3) if req_y_3 and req_y_3.strip() != '' else (float(record.yield_eaf3) if record and record.yield_eaf3 else float(settings.yield_eaf3 or 0))

        # Calculate Total Charge using dynamic yield
        ch_n = round(calc_charge(s_n, y_n))
        ch_2 = round(calc_charge(s_2, y_2))
        ch_3 = round(calc_charge(s_3, y_3))

        # 5. Calculate HM % Base (using dynamic yield)
        cph_n = calc_charge(float(settings.h_size_nof), y_n)
        cph_2 = calc_charge(float(settings.h_size_eaf2), y_2)
        cph_3 = calc_charge(float(settings.h_size_eaf3), y_3)

        base_hm_pct_n = round((float(settings.hm_nof) / cph_n) * 100, 2) if cph_n > 0 else 0
        base_hm_pct_2 = round((float(settings.hm_eaf2) / cph_2) * 100, 2) if cph_2 > 0 else 0
        base_hm_pct_3 = round((float(settings.hm_eaf3) / cph_3) * 100, 2) if cph_3 > 0 else 0

        req_hp_n = request.args.get('hp_nof')
        req_hp_2 = request.args.get('hp_e2')
        req_hp_3 = request.args.get('hp_e3')

        hm_pct_n = float(req_hp_n) if req_hp_n and req_hp_n.strip() != '' else (float(record.hm_pct_nof) if record else base_hm_pct_n)
        hm_pct_2 = float(req_hp_2) if req_hp_2 and req_hp_2.strip() != '' else (float(record.hm_pct_eaf2) if record else base_hm_pct_2)
        hm_pct_3 = float(req_hp_3) if req_hp_3 and req_hp_3.strip() != '' else (float(record.hm_pct_eaf3) if record else base_hm_pct_3)

        # 6. Calculate HM Requirement
        m_n = round(ch_n * (hm_pct_n / 100))
        m_2 = round(ch_2 * (hm_pct_2 / 100))
        m_3 = round(ch_3 * (hm_pct_3 / 100))

        # 7. Scrap & Buckets Formulas
        req_bk_2 = request.args.get('bk_e2')
        req_bk_3 = request.args.get('bk_e3')
        bk_2 = float(req_bk_2) if req_bk_2 and req_bk_2.strip() != '' else (float(record.buckets_eaf2) if record else float(settings.buckets_eaf2 or 0))
        bk_3 = float(req_bk_3) if req_bk_3 and req_bk_3.strip() != '' else (float(record.buckets_eaf3) if record else float(settings.buckets_eaf3 or 0))

        bc_e2 = bk_2 * 22
        bc_bc_e3 = bk_3 * 22

        parsada_e2 = bk_2 * 5
        parsada_e3 = bk_3 * 5
        scrap_e2 = bk_2 * 11
        scrap_e3 = bk_3 * 11

        df_e2 = max(0, bc_e2 - scrap_e2 - parsada_e2)
        df_e3 = max(0, bc_bc_e3 - scrap_e3 - parsada_e3)

        # 8. GPI & DRI Requirement Calculations
        req_gpi_n = request.args.get('gpi_nof')
        req_gpi_2 = request.args.get('gpi_e2')
        req_gpi_3 = request.args.get('gpi_e3')
        gpi_n = float(req_gpi_n) if req_gpi_n and req_gpi_n.strip() != '' else (float(record.gpi_nof) if record else 0)
        gpi_2 = float(req_gpi_2) if req_gpi_2 and req_gpi_2.strip() != '' else (float(record.gpi_eaf2) if record else 0)
        gpi_3 = float(req_gpi_3) if req_gpi_3 and req_gpi_3.strip() != '' else (float(record.gpi_eaf3) if record else 0)

        d_n = max(0, round(ch_n - m_n - gpi_n))
        d_2 = max(0, round(ch_2 - m_2 - bc_e2 - gpi_2))
        d_3 = max(0, round(ch_3 - m_3 - bc_bc_e3 - gpi_3))

        results.append({
            "date": f"{day:02d}-{month_num:02d}-{year_str}",
            "conditions": {"nof": c_n, "eaf2": c_2, "eaf3": c_3},
            "no_of_heats": {"nof": h_n, "eaf2": h_2, "eaf3": h_3, "total": h_n+h_2+h_3},
            "steel_production": {"nof": s_n, "eaf2": s_2, "eaf3": s_3, "total": round(s_n+s_2+s_3, 2)},
            "hm_pct": {"nof": hm_pct_n, "eaf2": hm_pct_2, "eaf3": hm_pct_3},
            "hm_requirement": {"nof": m_n, "eaf2": m_2, "eaf3": m_3, "total": round(m_n+m_2+m_3, 2)},
            "dri_requirement": {"nof": d_n, "eaf2": d_2, "eaf3": d_3, "total": round(d_n+d_2+d_3, 2)},
            "total_charge": {"nof": ch_n, "eaf2": ch_2, "eaf3": ch_3, "total": round(ch_n+ch_2+ch_3, 2)},
            "gpi": {"nof": gpi_n, "eaf2": gpi_2, "eaf3": gpi_3},
            "buckets": {"nof": settings.buckets_nof, "eaf2": bk_2, "eaf3": bk_3},
            "scrap": {"eaf2": round(scrap_e2, 2), "eaf3": round(scrap_e3, 2)},
            "parsada": {"eaf2": round(parsada_e2, 2), "eaf3": round(parsada_e3, 2)},
            "dri_fines": {"eaf2": round(df_e2, 2), "eaf3": round(df_e3, 2)},
            "bucket_charge": {"eaf2": round(bc_e2, 2), "eaf3": round(bc_bc_e3, 2)},
            "yield_pct": {"nof": y_n, "eaf2": y_2, "eaf3": y_3}
        })

    return jsonify(results)

@osp_bp.route('/save_osp_planning_batch', methods=['POST'])
def save_osp_planning_batch():
    data = request.json
    days = data.get('days', [])
    month_year = data.get('month_year')
    osp_partition_tag = f"OSP {month_year}" if not str(month_year).startswith("OSP") else month_year

    for d in days:
        p_date = datetime.strptime(d['date'], '%d-%m-%Y').date()
        record = OSPPlanningData.query.filter_by(planning_date=p_date, month_year=osp_partition_tag).first()
        
        if not record:
            record = OSPPlanningData(planning_date=p_date, month_year=osp_partition_tag)
            db.session.add(record)
        
        record.cond_nof, record.cond_eaf2, record.cond_eaf3 = d['cond_nof'], d['cond_eaf2'], d['cond_eaf3']
        record.heats_nof, record.heats_eaf2, record.heats_eaf3, record.heats_total = d['h_nof'], d['h_e2'], d['h_e3'], d['h_tot']
        record.steel_nof, record.steel_eaf2, record.steel_eaf3, record.steel_total = d['s_nof'], d['s_e2'], d['s_e3'], d['s_tot']
        record.hm_pct_nof, record.hm_pct_eaf2, record.hm_pct_eaf3 = d['hm_pct_nof'], d['hm_pct_eaf2'], d['hm_pct_eaf3']
        record.hm_req_nof, record.hm_req_eaf2, record.hm_req_eaf3, record.hm_req_total = d['hm_req_nof'], d['hm_req_eaf2'], d['hm_req_eaf3'], d['hm_req_tot']
        record.dri_req_nof, record.dri_req_eaf2, record.dri_req_eaf3, record.dri_req_total = d['dri_req_nof'], d['dri_req_eaf2'], d['dri_req_eaf3'], d['dri_req_tot']
        record.charge_nof, record.charge_eaf2, record.charge_eaf3, record.charge_total = d['c_nof'], d['c_e2'], d['c_e3'], d['c_tot']
        
        record.gpi_nof, record.gpi_eaf2, record.gpi_eaf3 = d['gpi_nof'], d['gpi_e2'], d['gpi_e3']
        record.buckets_eaf2, record.buckets_eaf3 = d['b_e2'], d['b_e3']
        record.scrap_eaf2, record.scrap_eaf3 = d['sc_e2'], d['sc_e3']
        record.parsada_eaf2, record.parsada_eaf3 = d['p_e2'], d['p_e3']
        record.dri_fines_eaf2, record.dri_fines_eaf3 = d['df_e2'], d['df_e3']
        record.bucket_charge_eaf2, record.bucket_charge_eaf3 = d['bc_e2'], d['bc_e3']
        record.yield_nof, record.yield_eaf2, record.yield_eaf3 = d['y_nof'], d['y_e2'], d['y_e3']

    db.session.commit()
    return jsonify({"success": True, "message": "OSP Data records saved securely."})