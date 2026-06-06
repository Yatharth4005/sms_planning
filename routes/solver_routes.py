from flask import Blueprint, request, jsonify
import pulp

solver_bp = Blueprint('solver_bp', __name__)

# =============================================================================
# CONSTANTS — all values taken directly from updated Excel (Planning_Final_1.xlsm)
# =============================================================================

# Default cost rates — Excel: INPUTS / Scenario Sheet → Cost Inputs
# (UI values from the furnace profile cards override these at runtime)
DEFAULT_RATES = {
    'hm':          30931.40,       # ₹/MT — BF hot metal & pig iron (same rate)
    'dri':         23754.93,       # ₹/MT
    'scrap':       23160.00,       # ₹/MT  ← updated from 23145.51
    'power':        2.9964,        # ₹/kWh
    'oxygen':       1.7843,        # ₹/Nm3
    'flux':         8.59950167,    # ₹/kg  ← updated from 8.56564 (Excel: ₹8,599.50/MT ÷ 1000)
    'carboniser':  11.3022,        # ₹/kg
    'elec_eaf':   260.07,          # ₹/kg
    'elec_lrf':   220.03,          # ₹/kg
}

# Transport cost matrix ₹/MT — Excel: INPUTS → Transport Cost Matrix (Section 6)
# Excel has two columns: SMS-II and SMS-III. NOF and EAF both feed SMS-II furnace.
# Therefore NOF and EAF share the same ₹/MT rate (SMS-II column).
TRANSPORT = {
    'bf1':     {'NOF': 110, 'EAF': 110, 'SMS3':  90},   # BF-1→SMS-II=110, BF-1→SMS-III=90
    'bf1_pig': {'NOF':   0, 'EAF':   0, 'SMS3':   0},   # Pig → 0 (no transport cost)
    'bf2':     {'NOF':  90, 'EAF':  90, 'SMS3': 110},   # BF-2→SMS-II=90,  BF-2→SMS-III=110
    'bf2_pig': {'NOF':   0, 'EAF':   0, 'SMS3':   0},   # Pig → 0
    'dri1':    {'NOF': 110, 'EAF': 110, 'SMS3':  90},   # DRI-1→SMS-II=110, DRI-1→SMS-III=90
    'dri2':    {'NOF':  90, 'EAF':  90, 'SMS3': 110},   # DRI-2→SMS-II=90,  DRI-2→SMS-III=110
}

# Source capacity MT/month — Excel: INPUTS → BF/DRI Sources
# NOTE: BF-1 reduced from 140,000 → 83,700; Pig caps = 0; DRI reduced from 60,000 → 58,900
BF_CAPS  = {'bf1': 83_700, 'bf1_pig': 0, 'bf2': 140_000, 'bf2_pig': 0}
DRI_CAPS = {'dri1': 58_900, 'dri2': 58_900}

# Total supply caps for LP constraints — Excel: SMS Planning → Capacity Check Section 5
TOTAL_HM_CAP  = sum(BF_CAPS.values())    # 223,700 MT  ← reduced from 300,000
TOTAL_DRI_CAP = sum(DRI_CAPS.values())   # 117,800 MT  ← reduced from 120,000

# Default furnace capacities (heats/month) — Excel: INPUTS → Capacity Input
# These are the INPUTS sheet defaults. The Scenario Sheet can override them
# (e.g. Scenario: NOF=858, EAF=264). The UI should send these per scenario.
# The solver receives actual heat caps from the UI in `sms_params[m]['max_heats']`.
# Fallback defaults below match the INPUTS sheet.
DEFAULT_MAX_HEATS = {
    'NOF':  1023,   # 33 heats/day × 31 days — Excel INPUTS sheet
    'EAF':  1023,   # 33 heats/day × 31 days — Excel INPUTS sheet
    'SMS3': 1085,   # 35 heats/day × 31 days — Excel INPUTS sheet
}

# SMS-II NOF and EAF share the same furnace → combined cap applies
# Excel: SMS-II NOF heats + SMS-II EAF heats ≤ total SMS-II capacity
# INPUTS sheet total SMS-II cap = 1023 (combined for both NOF+EAF)
# The individual mode max_heats passed by UI also apply as upper bounds.
SMS2_COMBINED_MAX = 2046  # NOF (1023) + EAF (1023) combined cap on SMS-II — Excel INPUTS sheet


# =============================================================================
# DEFAULT SMS PARAMETERS — updated from new Excel INPUTS sheet
# These are only used if the UI does not send sms_params (safety fallback).
# The UI should always send these from the furnace profile cards.
# =============================================================================
DEFAULT_SMS_PARAMS = {
    'NOF': {
        'heat_size':  102,
        'yield':      0.875,                  # updated from 0.8749
        'hm':         97,                     # updated from 82.424725285
        'dri':        19.57142857142857,      # updated from 17.967802683
        'scrap':      0,                      # updated from 1.607472032
        'eaf_power':  0,
        'lrf_power':  71.938,
        'aux_power':  166.874,
        'oxygen':     62.09772192914252,
        'flux':       106.958,
        'carboniser': 2.632,
        'elec_eaf':   0,
        'elec_lrf':   0.658,                  # updated from 0.639
    },
    'EAF': {
        'heat_size':  102,
        'yield':      0.8263,
        'hm':         55,                     # updated from 61
        'dri':        49,                     # updated from 39
        'scrap':      19.441849207309687,     # updated from 2
        'eaf_power':  303.138,
        'lrf_power':  71.938,
        'aux_power':  167.874,
        'oxygen':     42.701,
        'flux':       136.961,
        'carboniser': 4.839,
        'elec_eaf':   1.033,
        'elec_lrf':   0.658,                  # updated from 0.639
    },
    'SMS3': {
        'heat_size':  102,
        'yield':      0.84,                   # updated from 0.835
        'hm':         59.5,                   # updated from 58.5
        'dri':        53,                     # updated from 41.5
        'scrap':      8.92857142857143,       # updated from 2
        'eaf_power':  340.799,
        'lrf_power':  55.264,
        'aux_power':  94.697,
        'oxygen':     45,                     # updated from 44.711
        'flux':       132.658,
        'carboniser': 4.697,
        'elec_eaf':   1.11,
        'elec_lrf':   0.515,
    },
}


# =============================================================================
# HELPERS
# =============================================================================

def compute_heat_cost(p, rates):
    """Cost per heat cycle (₹/heat).
    
    RM inputs (hm, dri, scrap) are in MT/heat — direct multiplication gives ₹/heat.
    Conversion inputs (power, oxygen, flux, etc.) are in per-ton-of-liquid-steel units;
    multiplying by heat_size converts them to per-heat totals.
    
    Total cost per heat is used in the LP as: total_cost = heats × heat_cost_per_heat,
    where heats = production_MT / heat_size (matching Excel Section 3 formula).
    """
    total_power = p['eaf_power'] + p['lrf_power'] + p['aux_power']

    # Raw Material Cost per heat (MT/heat × ₹/MT)
    cost_rm = (
        p['hm']    * rates['hm']    +
        p['dri']   * rates['dri']   +
        p['scrap'] * rates['scrap']
    )

    # Conversion Cost per heat: inputs are per-ton → multiply by heat_size to get per-heat
    cost_conv = (
        total_power      * rates['power']      +
        p['oxygen']      * rates['oxygen']     +
        p['flux']        * rates['flux']       +
        p['carboniser']  * rates['carboniser'] +
        p['elec_eaf']    * rates['elec_eaf']   +
        p['elec_lrf']    * rates['elec_lrf']
    ) * p['heat_size']
    return cost_rm + cost_conv
    
def distribute(total, caps):
    """Priority-fill source allocation — Excel: BF & DRI Allocation Table 6."""
    dist = {}
    remaining = total
    for src, cap in caps.items():
        take = min(remaining, cap)
        dist[src] = take
        remaining -= take
    return dist


def compute_transport_cost(hm_dist, dri_dist, req_hm, req_dri, h_vals, sms):
    """
    Post-solve transport cost — Excel: COSTING sheet Table 6.

    Each source's allocated qty is split across SMS modes proportionally to
    how much of that material type each mode consumes, then multiplied by
    the per-route transport rate.
    """
    transport_cost = 0.0
    transport_detail = {}

    for src, qty in hm_dist.items():
        for m in ('NOF', 'EAF', 'SMS3'):
            frac = (h_vals[m] * sms[m]['hm'] / req_hm) if req_hm > 0 else 0
            qty_m = qty * frac
            rate  = TRANSPORT[src][m]
            cost  = qty_m * rate
            transport_detail[f"{src}__{m}"] = {'qty': qty_m, 'rate': rate, 'cost': cost}
            transport_cost += cost

    for src, qty in dri_dist.items():
        for m in ('NOF', 'EAF', 'SMS3'):
            frac = (h_vals[m] * sms[m]['dri'] / req_dri) if req_dri > 0 else 0
            qty_m = qty * frac
            rate  = TRANSPORT[src][m]
            cost  = qty_m * rate
            transport_detail[f"{src}__{m}"] = {'qty': qty_m, 'rate': rate, 'cost': cost}
            transport_cost += cost

    return transport_cost, transport_detail


def parse_sms_params(sms_raw):
    """
    Parse SMS parameters from UI payload.

    The JS sends a single 'power' field (combined EAF+LRF+Aux total).
    If the UI is later updated to send separate fields, both formats are handled.
    """
    sms = {}
    for m in ('NOF', 'EAF', 'SMS3'):
        p = sms_raw.get(m, DEFAULT_SMS_PARAMS[m])

        # Power: accept separate fields OR legacy single 'power' field
        if 'eaf_power' in p and 'lrf_power' in p and 'aux_power' in p:
            eaf_pw = float(p['eaf_power'])
            lrf_pw = float(p['lrf_power'])
            aux_pw = float(p['aux_power'])
        else:
            # JS sends combined total — treat as (eaf+lrf+aux) in one field
            combined = float(p.get('power', 0))
            eaf_pw, lrf_pw, aux_pw = combined, 0.0, 0.0

        sms[m] = {
            'heat_size':  float(p.get('heat_size',  DEFAULT_SMS_PARAMS[m]['heat_size'])),
            'yield':      float(p.get('yield',       DEFAULT_SMS_PARAMS[m]['yield'])),
            'hm':         float(p.get('hm',          DEFAULT_SMS_PARAMS[m]['hm'])),
            'dri':        float(p.get('dri',         DEFAULT_SMS_PARAMS[m]['dri'])),
            'scrap':      float(p.get('scrap',       DEFAULT_SMS_PARAMS[m]['scrap'])),
            'eaf_power':  eaf_pw,
            'lrf_power':  lrf_pw,
            'aux_power':  aux_pw,
            'oxygen':     float(p.get('oxygen',      DEFAULT_SMS_PARAMS[m]['oxygen'])),
            'flux':       float(p.get('flux',        DEFAULT_SMS_PARAMS[m]['flux'])),
            'carboniser': float(p.get('carboniser',  DEFAULT_SMS_PARAMS[m]['carboniser'])),
            'elec_eaf':   float(p.get('elec_eaf',    DEFAULT_SMS_PARAMS[m]['elec_eaf'])),
            'elec_lrf':   float(p.get('elec_lrf',    DEFAULT_SMS_PARAMS[m]['elec_lrf'])),
            # max_heats: UI sends per scenario (Scenario Sheet values override INPUTS defaults)
            'max_heats':  float(p.get('max_heats',   DEFAULT_MAX_HEATS[m])),
            # min_prod: minimum MT that must be produced by this SMS unit each month
            'min_prod':   float(p.get('min_prod',    0)),
        }
    return sms


# =============================================================================
# API ROUTE
# =============================================================================

@solver_bp.route('/api/run_solver', methods=['POST'])
def run_solver():
    try:
        data    = request.json
        rm_data = data['rm_data']

        # ------------------------------------------------------------------
        # 0. Resolve cost rates (UI overrides defaults for hm, dri, scrap)
        # ------------------------------------------------------------------
        ui_rates = data.get('rm_rates', {})
        rates = {**DEFAULT_RATES,
                 'hm':    float(ui_rates.get('hm',    DEFAULT_RATES['hm'])),
                 'dri':   float(ui_rates.get('dri',   DEFAULT_RATES['dri'])),
                 'scrap': float(ui_rates.get('scrap', DEFAULT_RATES['scrap']))}

        # ------------------------------------------------------------------
        # 1. Parse SMS parameters from UI
        # ------------------------------------------------------------------
        sms = parse_sms_params(data.get('sms_params', {}))

        # ------------------------------------------------------------------
        # 2. Cost-per-heat coefficients (Excel COSTING formula)
        # ------------------------------------------------------------------
        heat_costs = {m: compute_heat_cost(sms[m], rates) for m in ('NOF', 'EAF', 'SMS3')}

        # ------------------------------------------------------------------
        # 3. Build LP (Contribution Margin Optimization via Yield Alignment)
        # ------------------------------------------------------------------
        prob  = pulp.LpProblem("JSL_Strategic_Optimizer", pulp.LpMaximize)
        ids   = [r['id'] for r in rm_data]
        modes = ['NOF', 'EAF', 'SMS3']

        # Decision variables: liquid steel MT per RM grade per mode
        prod  = pulp.LpVariable.dicts("Prod",  (ids, modes), lowBound=0)
        unmet = pulp.LpVariable.dicts("Unmet", ids,          lowBound=0)

        # Heats per mode — Excel: Heats = Production / heat_size
        # NOTE: The Excel decision variable is liquid-steel MT and heat_size is liquid-steel per heat.
        # Yield is NOT applied here; it is baked into the demand/SP relationship downstream.
        # Dividing by (heat_size × yield) was the root bug causing ~14% over-count of heats
        # and therefore ~14% over-estimate of costs and under-estimate of capacity.
        heats = {
            m: pulp.lpSum(prod[r][m] for r in ids) / sms[m]['heat_size']
            for m in modes
        }

        # 3a. Demand constraints (per RM grade)
        for r in rm_data:
            rid = r['id']
            total_prod = pulp.lpSum(prod[rid][m] for m in modes)
            prob += total_prod + unmet[rid] >= r['min'], f"min_dem_{rid}"
            prob += total_prod <= r['max'], f"max_dem_{rid}"
            if not r['feas_nof']:  prob += prod[rid]['NOF']  == 0, f"no_nof_{rid}"
            if not r['feas_eaf']:  prob += prod[rid]['EAF']  == 0, f"no_eaf_{rid}"
            if not r['feas_sms3']: prob += prod[rid]['SMS3'] == 0, f"no_s3_{rid}"

        # 3b. Individual furnace mode heat caps (from UI / scenario)
        for m in modes:
            prob += heats[m] <= sms[m]['max_heats'], f"heat_cap_{m}"
            # Min production: sum of all RM allocations to this mode >= min_prod
            if sms[m]['min_prod'] > 0:
                prob += pulp.lpSum(prod[r][m] for r in ids) >= sms[m]['min_prod'], f"min_prod_{m}"
        # SMS-II combined cap (NOF + EAF)
        prob += (
            heats['NOF'] + heats['EAF']
        ) <= SMS2_COMBINED_MAX, "sms2_combined_cap"

        # 3c. Upstream Raw Material Supply Bounds
        prob += pulp.lpSum(
            heats[m] * sms[m]['hm'] for m in modes
        ) <= TOTAL_HM_CAP, "total_hm_cap"

        prob += pulp.lpSum(
            heats[m] * sms[m]['dri'] for m in modes
        ) <= TOTAL_DRI_CAP, "total_dri_cap"

        # 3d. CORRECTED OBJECTIVE FUNCTION: Optimize directly for true financial margins
        # Revenue is generated by finished product sales. Costs are computed per dynamic heat cycle.
        revenue   = pulp.lpSum(prod[r['id']][m] * r['sp'] for r in rm_data for m in modes)
        prod_cost = pulp.lpSum(heats[m] * heat_costs[m] for m in modes)
        penalty   = pulp.lpSum(unmet[i] * 1_000_000 for i in ids)
        
        # Transport cost in LP objective: use weighted average rate per mode so the solver
        # makes allocation decisions consistent with actual post-solve transport costs.
        # SMS-II (NOF+EAF): BF-1=110, BF-2=90 for HM; DRI-1=110, DRI-2=90 → avg ~100 ₹/MT of material
        # SMS-III: BF-1=90, BF-2=110, DRI-1=90, DRI-2=110 → avg ~100 ₹/MT of material
        # Transport is applied on HM+DRI quantities, which = heats × (hm+dri) per heat
        TRANSPORT_AVG = {'NOF': 100, 'EAF': 100, 'SMS3': 100}
        estimated_transport = pulp.lpSum(
            heats[m] * (sms[m]['hm'] + sms[m]['dri']) * TRANSPORT_AVG[m]
            for m in modes
        )

        prob += revenue - prod_cost - estimated_transport - penalty

        # ------------------------------------------------------------------
        # 4. Solve
        # ------------------------------------------------------------------
        prob.solve(pulp.PULP_CBC_CMD(msg=0))

        if pulp.LpStatus[prob.status] != "Optimal":
            return jsonify({"status": "Infeasible"})

        # ------------------------------------------------------------------
        # 5. Extract results
        # ------------------------------------------------------------------
        h_vals = {m: pulp.value(heats[m]) for m in modes}
        h_n, h_e, h_s = h_vals['NOF'], h_vals['EAF'], h_vals['SMS3']

        # RM requirements — Excel: RM Consumption Section 4
        req_hm    = h_n*sms['NOF']['hm']    + h_e*sms['EAF']['hm']    + h_s*sms['SMS3']['hm']
        req_dri   = h_n*sms['NOF']['dri']   + h_e*sms['EAF']['dri']   + h_s*sms['SMS3']['dri']
        req_scrap = h_n*sms['NOF']['scrap'] + h_e*sms['EAF']['scrap'] + h_s*sms['SMS3']['scrap']

        # Source distribution — Excel: BF & DRI Allocation Table 6
        hm_dist    = distribute(req_hm,    BF_CAPS)
        dri_dist   = distribute(req_dri,   DRI_CAPS)
        scrap_dist = {'scrap': req_scrap}

        # Source breakdown split by SMS mode (for display table)
        src_break = {}
        for s_id, total_val in {**hm_dist, **dri_dist, **scrap_dist}.items():
            if 'bf'    in s_id: m_type, total_req = 'hm',    req_hm
            elif 'dri' in s_id: m_type, total_req = 'dri',   req_dri
            else:               m_type, total_req = 'scrap', req_scrap
            denom = total_req if total_req > 0 else 1
            src_break[s_id] = {
                "nof":   total_val * (h_n * sms['NOF'][m_type])   / denom,
                "eaf":   total_val * (h_e * sms['EAF'][m_type])   / denom,
                "s3":    total_val * (h_s * sms['SMS3'][m_type])  / denom,
                "total": total_val,
            }

        # Aggregate total rows (requirement + allocation summary)
        for key, m_type, total_req in [
            ("bf_total",    'hm',    req_hm),
            ("dri_total",   'dri',   req_dri),
            ("scrap_total", 'scrap', req_scrap),
        ]:
            src_break[key] = {
                "nof":   h_n * sms['NOF'][m_type],
                "eaf":   h_e * sms['EAF'][m_type],
                "s3":    h_s * sms['SMS3'][m_type],
                "total": total_req,
            }
        # Requirement rows (used by JS source table "BF TOTAL REQUIREMENT" rows)
        src_break["bf_req"]    = src_break["bf_total"].copy()
        src_break["dri_req"]   = src_break["dri_total"].copy()
        src_break["scrap_req"] = src_break["scrap_total"].copy()

        # Transport cost — Excel: COSTING Table 6 (post-solve)
        transport_cost, transport_detail = compute_transport_cost(
            hm_dist, dri_dist, req_hm, req_dri, h_vals, sms
        )

        # Cost summary per mode — Excel: COSTING Tables 3–7
        # Production = heats × heat_size (liquid steel MT). Conversion inputs are per-ton of liquid steel.
        cost_summary = {}
        for m in modes:
            p   = sms[m]
            hs  = p['heat_size']
            yl  = p['yield']
            h   = h_vals[m]
            
            ls  = h * hs             # liquid steel MT = heats × heat_size
            tp  = p['eaf_power'] + p['lrf_power'] + p['aux_power']
            cost_summary[m] = {
                'heats':        h,
                'liquid_steel': ls,
                'raw_input':    ls / yl if yl > 0 else 0,   # display only: gross input before yield
                'cost_hm':      h * p['hm']    * rates['hm'],
                'cost_dri':     h * p['dri']   * rates['dri'],
                'cost_scrap':   h * p['scrap'] * rates['scrap'],
                'cost_power':   ls * tp              * rates['power'],
                'cost_oxygen':  ls * p['oxygen']     * rates['oxygen'],
                'cost_flux':    ls * p['flux']       * rates['flux'],
                'cost_carb':    ls * p['carboniser'] * rates['carboniser'],
                'cost_eeaf':    ls * p['elec_eaf']   * rates['elec_eaf'],
                'cost_elrf':    ls * p['elec_lrf']   * rates['elec_lrf'],
            }

        total_prod_cost = pulp.value(prod_cost)
        grand_total     = total_prod_cost + transport_cost

        # Allocation rows per RM grade
        alloc = [
            {
                "id":     r['id'],
                "type":   r['type'],
                "cat":    r['cat'],
                "min":    r['min'],
                "max":    r['max'],
                "sp_val": r['sp'],
                "nof":    pulp.value(prod[r['id']]['NOF']),
                "eaf":    pulp.value(prod[r['id']]['EAF']),
                "sms3":   pulp.value(prod[r['id']]['SMS3']),
                "total":  sum(pulp.value(prod[r['id']][m]) for m in modes),
                "unmet":  pulp.value(unmet[r['id']]),
            }
            for r in rm_data
        ]
        print("\n========== SOLVER DEBUG ==========")
        print("NOF Heats:", h_n)
        print("EAF Heats:", h_e)
        print("SMS3 Heats:", h_s)
        print("HM Required:", req_hm)
        print("DRI Required:", req_dri)
        print("Scrap Required:", req_scrap)
        print("Revenue:", pulp.value(revenue))
        print("Production Cost:", total_prod_cost)
        print("Transport Cost:", transport_cost)
        print("Profit:", pulp.value(revenue) - grand_total)
        print("==================================\n")
        
        return jsonify({
            "status":               "Optimal",
            "total_revenue":       pulp.value(revenue),
            "total_benefit":        pulp.value(revenue),
            "total_cost":           total_prod_cost,       # excl. transport (LP objective cost)
            "total_transport_cost": transport_cost,
            "grand_total_cost":     grand_total,           # = Excel Table 7 Grand Total
            "total_profit":         pulp.value(revenue) - grand_total,
            "h_nof":                h_n,
            "h_eaf":                h_e,
            "h_sms3":               h_s,
            "total_prod":           sum(pulp.value(prod[r][m]) for r in ids for m in modes),
            "allocation":           alloc,
            "source_breakdown":     src_break,
            "transport_detail":     transport_detail,
            "cost_summary":         cost_summary,
            "req_mt": {
                "hm":    req_hm,
                "dri":   req_dri,
                "scrap": req_scrap,
            },
            "capacity_used": {
                "h_nof":       h_n,
                "h_eaf":       h_e,
                "h_sms3":      h_s,
                "hm_used":     req_hm,
                "dri_used":    req_dri,
                "hm_cap":      TOTAL_HM_CAP,
                "dri_cap":     TOTAL_DRI_CAP,
            },
        })

    except Exception as e:
        import traceback
        return jsonify({"status": "Error", "message": str(e),
                        "trace": traceback.format_exc()}), 500