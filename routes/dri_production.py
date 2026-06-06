from flask import Blueprint, request, jsonify
from db import db, KilnPlanning
import traceback

# ── safe optional imports ─────────────────────────────────────────
# These models may not exist in older db.py versions.
# We import them safely so the app still starts even if they're missing.
try:
    from db import SteelMonthlyPlanningData
    _HAS_STEEL = True
except ImportError:
    _HAS_STEEL = False

try:
    from db import DriMonthly
    _HAS_DRI_MONTHLY = True
except ImportError:
    _HAS_DRI_MONTHLY = False

dri_analysis_bp = Blueprint('dri_analysis_bp', __name__)


# ═══════════════════════════════════════════════════════════════════
#  GET  /api/dri/production?fin_year=2026&month=May
#
#  Returns kiln operational data (saved from kiln_operations page)
#  + DRI requirement totals from steel planning (if available).
#  Used by dri_production.js capacity-vs-requirement insight panel.
# ═══════════════════════════════════════════════════════════════════
@dri_analysis_bp.route('/api/dri/production', methods=['GET'])
def dri_production_api():
    fin_year_str = request.args.get('fin_year', '').strip()
    month        = request.args.get('month', '').strip()

    if not fin_year_str or not month:
        return jsonify({"error": "fin_year and month are required"}), 400

    try:
        fin_year = int(fin_year_str)
    except ValueError:
        return jsonify({"error": "fin_year must be an integer"}), 400

    # ── 1. Kiln records saved by kiln_operations page ────────────────
    records = KilnPlanning.query.filter_by(
        fin_year=fin_year,
        month=month
    ).order_by(KilnPlanning.kiln_num).all()

    dri1_cap = 350
    dri2_cap = 500
    if records:
        dri1_cap = int(records[0].dri1_cap) if records[0].dri1_cap else 350
        dri2_cap = int(records[0].dri2_cap) if records[0].dri2_cap else 500

    saved_map  = {r.kiln_num: r for r in records}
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

    # ── 2. DRI requirement totals from Steel Planning (optional) ─────
    dri_req = {"nof": 0, "eaf2": 0, "eaf3": 0, "total": 0}

    if _HAS_STEEL:
        try:
            month_index_map = {
                "April": 4, "May": 5, "June": 6, "July": 7,
                "August": 8, "September": 9, "October": 10, "November": 11,
                "December": 12, "January": 1, "February": 2, "March": 3
            }
            m_idx    = month_index_map.get(month, 0)
            cal_year = fin_year if m_idx >= 4 else fin_year + 1
            month_year_key = f"{month} {cal_year}"

            steel_rows = SteelMonthlyPlanningData.query.filter_by(
                month_year=month_year_key
            ).all()

            nof  = sum(float(r.dri_req_nof  or 0) for r in steel_rows)
            eaf2 = sum(float(r.dri_req_eaf2 or 0) for r in steel_rows)
            eaf3 = sum(float(r.dri_req_eaf3 or 0) for r in steel_rows)
            dri_req = {
                "nof":   round(nof,  2),
                "eaf2":  round(eaf2, 2),
                "eaf3":  round(eaf3, 2),
                "total": round(nof + eaf2 + eaf3, 2)
            }
        except Exception:
            pass   # silently return zeros if steel table has issues

    return jsonify({
        "kilns":           kilns_data,
        "dri1_cap":        dri1_cap,
        "dri2_cap":        dri2_cap,
        "dri_requirement": dri_req
    })


# ═══════════════════════════════════════════════════════════════════
#  GET  /api/dri/monthly_summary?fin_year=2026&month=May
# ═══════════════════════════════════════════════════════════════════
@dri_analysis_bp.route('/api/dri/monthly_summary', methods=['GET'])
def dri_monthly_summary():
    if not _HAS_DRI_MONTHLY:
        return jsonify([])   # graceful empty response if model missing

    fin_year_str = request.args.get('fin_year', '').strip()
    month        = request.args.get('month', '').strip()

    if not fin_year_str or not month:
        return jsonify({"error": "fin_year and month are required"}), 400

    records = DriMonthly.query.filter_by(
        financial_year=f"{fin_year_str}-{int(fin_year_str)+1}",
        month_name=month
    ).all()

    result = []
    for r in records:
        result.append({
            "month":          r.month_name,
            "financial_year": r.financial_year,
            "dri1": {
                "k1": float(r.dri1_k1 or 0), "k2": float(r.dri1_k2 or 0),
                "k3": float(r.dri1_k3 or 0), "k4": float(r.dri1_k4 or 0),
                "k5": float(r.dri1_k5 or 0), "k6": float(r.dri1_k6 or 0),
                "total": float(r.dri1_total or 0),
                "shutdown": r.dri1_shutdown or ""
            },
            "dri2": {
                "k7":  float(r.dri2_k7  or 0), "k8":  float(r.dri2_k8  or 0),
                "k9":  float(r.dri2_k9  or 0), "k10": float(r.dri2_k10 or 0),
                "total": float(r.dri2_total or 0),
                "shutdown": r.dri2_shutdown or ""
            },
            "lumps": {
                "nof":     float(r.lumps_nof     or 0),
                "eaf_ii":  float(r.lumps_eaf_ii  or 0),
                "eaf_iii": float(r.lumps_eaf_iii or 0),
                "total":   float(r.lumps_total   or 0)
            }
        })
    return jsonify(result)