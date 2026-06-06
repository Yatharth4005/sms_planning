from flask import Blueprint, request, jsonify
from db import db, KilnPlanning
import traceback

kiln_bp = Blueprint('kiln_bp', __name__)


# ═══════════════════════════════════════════════════════════════════
#  GET  /api/kiln/load?fin_year=2026&month=May
#  Called by BOTH kiln_operations.js AND dri_production.js
# ═══════════════════════════════════════════════════════════════════
@kiln_bp.route('/api/kiln/load', methods=['GET'])
def kiln_load():
    fin_year_str = request.args.get('fin_year', '').strip()
    month        = request.args.get('month', '').strip()

    if not fin_year_str or not month:
        return jsonify({"error": "fin_year and month are required"}), 400

    try:
        fin_year = int(fin_year_str)
    except ValueError:
        return jsonify({"error": "fin_year must be an integer"}), 400

    records = KilnPlanning.query.filter_by(
        fin_year=fin_year,
        month=month
    ).order_by(KilnPlanning.kiln_num).all()

    # ── If no records exist yet, return 10 default RUNNING rows ─────
    # This ensures dri_production.js always gets a valid response
    # and never falls into the catch() block with empty state.
    if not records:
        default_kilns = []
        for k in range(1, 11):
            default_kilns.append({
                "kiln":        k,
                "month":       month,
                "fin_year":    fin_year,
                "status":      "RUNNING",
                "camp_no":     "",
                "start_date":  "",
                "restart_est": "Continuous",
                "dri_planned": 0.0,
            })
        return jsonify({
            "kilns":    default_kilns,
            "dri1_cap": 350,
            "dri2_cap": 500,
            "source":   "default"
        })

    # ── Build response from saved DB records ─────────────────────────
    dri1_cap = int(records[0].dri1_cap) if records[0].dri1_cap else 350
    dri2_cap = int(records[0].dri2_cap) if records[0].dri2_cap else 500

    saved_map = {r.kiln_num: r for r in records}

    kilns_data = []
    for k in range(1, 11):
        r = saved_map.get(k)
        if r:
            kilns_data.append({
                "kiln":        r.kiln_num,
                "month":       r.month,
                "fin_year":    r.fin_year,
                "status":      r.status      or "RUNNING",
                "camp_no":     r.camp_no     or "",
                "start_date":  r.start_date  or "",
                "restart_est": r.restart_est or "Continuous",
                "dri_planned": float(r.dri_planned) if r.dri_planned is not None else 0.0,
            })
        else:
            kilns_data.append({
                "kiln":        k,
                "month":       month,
                "fin_year":    fin_year,
                "status":      "RUNNING",
                "camp_no":     "",
                "start_date":  "",
                "restart_est": "Continuous",
                "dri_planned": 0.0,
            })

    return jsonify({
        "kilns":    kilns_data,
        "dri1_cap": dri1_cap,
        "dri2_cap": dri2_cap,
        "source":   "database"
    })


# ═══════════════════════════════════════════════════════════════════
#  POST /api/kiln/save
#  Called by kiln_operations.js saveAllKilns()
# ═══════════════════════════════════════════════════════════════════
@kiln_bp.route('/api/kiln/save', methods=['POST'])
def kiln_save():
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "message": "No JSON payload received"}), 400

        kilns_list = data.get('kilns', [])
        if not kilns_list:
            return jsonify({"success": False, "message": "No kiln records in payload"}), 400

        global_dri1_cap = data.get('dri1_cap')
        global_dri2_cap = data.get('dri2_cap')

        saved_count = 0
        for item in kilns_list:
            fin_year = item.get('fin_year')
            month    = (item.get('month') or '').strip()
            kiln_num = item.get('kiln')

            if not fin_year or not month or kiln_num is None:
                continue

            record = KilnPlanning.query.filter_by(
                fin_year=fin_year,
                month=month,
                kiln_num=kiln_num
            ).first()

            if not record:
                record = KilnPlanning(
                    fin_year=fin_year,
                    month=month,
                    kiln_num=kiln_num
                )
                db.session.add(record)

            if 'status' in item:
                record.status = item['status'] or 'RUNNING'
            if 'camp_no' in item:
                record.camp_no = item['camp_no']
            if 'start_date' in item:
                record.start_date = item['start_date']
            if 'restart_est' in item:
                val = item['restart_est']
                record.restart_est = val if val and val != 'Continuous' else None
            if 'dri_planned' in item:
                record.dri_planned = float(item['dri_planned']) if item['dri_planned'] else 0.0
            if global_dri1_cap is not None:
                record.dri1_cap = int(global_dri1_cap)
            if global_dri2_cap is not None:
                record.dri2_cap = int(global_dri2_cap)

            saved_count += 1

        db.session.commit()
        return jsonify({
            "success": True,
            "message": f"Kiln planning saved successfully. ({saved_count} records)"
        })

    except Exception as e:
        db.session.rollback()
        print("ERROR in /api/kiln/save:\n", traceback.format_exc())
        return jsonify({"success": False, "message": str(e)}), 500


# ═══════════════════════════════════════════════════════════════════
#  POST /api/dri/save_planned_flow
#  Called by dri_production.js — only updates dri_planned
# ═══════════════════════════════════════════════════════════════════
@kiln_bp.route('/api/dri/save_planned_flow', methods=['POST'])
def dri_save_planned_flow():
    try:
        data = request.get_json(force=True)
        if not data:
            return jsonify({"success": False, "message": "No JSON payload received"}), 400

        fin_year       = data.get('fin_year')
        global_dri1cap = data.get('dri1_cap')
        global_dri2cap = data.get('dri2_cap')
        kilns_list     = data.get('kilns', [])

        if not fin_year or not kilns_list:
            return jsonify({"success": False, "message": "fin_year and kilns are required"}), 400

        for item in kilns_list:
            month    = (item.get('month') or '').strip()
            kiln_num = item.get('kiln')
            planned  = item.get('dri_planned', 0)

            if not month or kiln_num is None:
                continue

            record = KilnPlanning.query.filter_by(
                fin_year=fin_year,
                month=month,
                kiln_num=kiln_num
            ).first()

            if not record:
                record = KilnPlanning(
                    fin_year=fin_year,
                    month=month,
                    kiln_num=kiln_num,
                    status='RUNNING'
                )
                db.session.add(record)

            record.dri_planned = float(planned) if planned else 0.0
            if global_dri1cap is not None:
                record.dri1_cap = int(global_dri1cap)
            if global_dri2cap is not None:
                record.dri2_cap = int(global_dri2cap)

        db.session.commit()
        return jsonify({"success": True, "message": "DRI planned flow saved successfully."})

    except Exception as e:
        db.session.rollback()
        print("ERROR in /api/dri/save_planned_flow:\n", traceback.format_exc())
        return jsonify({"success": False, "message": str(e)}), 500
