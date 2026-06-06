from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

class PlanningMaster(db.Model):
    __tablename__ = 'planning_master'
    id = db.Column(db.Integer, primary_key=True)
    planning_date = db.Column(db.Date, unique=True, nullable=False)
    mode = db.Column(db.String(20), default='Daily')

class CasterPlanning(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    planning_id = db.Column(db.Integer, db.ForeignKey('planning_master.id'))
    production_unit = db.Column(db.String(50))
    caster_type = db.Column(db.String(50))
    section = db.Column(db.String(100))
    grade = db.Column(db.String(100))
    customer_type = db.Column(db.String(100))
    plan_qty = db.Column(db.Float)
    actual_qty = db.Column(db.Float)
    shutdown_hrs = db.Column(db.Float, default=0) # <--- THIS MUST BE HERE

class SMSPlanning(db.Model):
    __tablename__ = 'sms_planning'
    id = db.Column(db.Integer, primary_key=True)
    planning_id = db.Column(db.Integer, db.ForeignKey('planning_master.id', ondelete='CASCADE'))
    furnace_code = db.Column(db.String(20)) # EAF-II, NOF, EAF-III, SMS2
    steel_qty = db.Column(db.Float, default=0)
    hm_qty = db.Column(db.Float, default=0)
    dri_qty = db.Column(db.Float, default=0)

class HotMetalPlanning(db.Model):
    __tablename__ = 'hot_metal_planning'
    id = db.Column(db.Integer, primary_key=True)
    planning_id = db.Column(db.Integer, db.ForeignKey('planning_master.id', ondelete='CASCADE'))
    bf_unit = db.Column(db.String(20))
    item_name = db.Column(db.String(50))
    customer = db.Column(db.String(100))
    plan_qty = db.Column(db.Float, default=0)
    actual_qty = db.Column(db.Float, default=0)

class DRIPlanning(db.Model):
    __tablename__ = 'dri_planning'
    id = db.Column(db.Integer, primary_key=True)
    planning_id = db.Column(db.Integer, db.ForeignKey('planning_master.id', ondelete='CASCADE'))
    kiln_name = db.Column(db.String(20))
    customer = db.Column(db.String(100))
    plan_qty = db.Column(db.Float, default=0)
    actual_qty = db.Column(db.Float, default=0)



class SectionMaster(db.Model):
    __tablename__ = 'section_master'
    id = db.Column(db.Integer, primary_key=True)
    shop = db.Column(db.String(100))
    caster = db.Column(db.String(100))
    strand = db.Column(db.String(50))
    material_grade = db.Column(db.String(100))
    size_description = db.Column(db.String(100))
    thickness_mm = db.Column(db.Float) # Changed to Float for better Excel compatibility
    speed_mpm = db.Column(db.Float)
    throughput_tph = db.Column(db.Float)
    sect_change_time_min = db.Column(db.Integer)
    seq_startup_time_min = db.Column(db.Integer)
    process_route = db.Column(db.String(50))
    planned_maint_weekly_min = db.Column(db.Integer)
    unplanned_maint_weekly_min = db.Column(db.Integer)
    yield_percent = db.Column(db.Float)
    seq_length_heats = db.Column(db.Integer)
    min_batch_size_mt = db.Column(db.Float)
    max_batch_size_mt = db.Column(db.Float)


 # Inside db.py
class SteelSetting(db.Model):
    __tablename__ = 'steel_setting'
    id = db.Column(db.Integer, primary_key=True)
    shop_name = db.Column(db.String(50), nullable=False, default="SMS")
    
    planning_month_year = db.Column(db.String(30), nullable=False)
    
    # Normal Planning (Heats)
    norm_plan_nof = db.Column(db.Integer, default=0)
    norm_plan_eaf2 = db.Column(db.Integer, default=0)
    norm_plan_eaf3 = db.Column(db.Integer, default=0)
    norm_plan_total = db.Column(db.Integer, default=0)
    
    # EBT & Shell Changes
    ebt_nof = db.Column(db.Integer, default=0)
    ebt_eaf2 = db.Column(db.Integer, default=0)
    ebt_eaf3 = db.Column(db.Integer, default=0)
    shl_nof = db.Column(db.Integer, default=0)
    shl_eaf2 = db.Column(db.Integer, default=0)
    shl_eaf3 = db.Column(db.Integer, default=0)
    
    # Technical Parameters
    h_size_nof = db.Column(db.Numeric(10, 2), default=0.00)
    h_size_eaf2 = db.Column(db.Numeric(10, 2), default=0.00)
    h_size_eaf3 = db.Column(db.Numeric(10, 2), default=0.00)
    hm_nof = db.Column(db.Numeric(10, 2), default=0.00)
    hm_eaf2 = db.Column(db.Numeric(10, 2), default=0.00)
    hm_eaf3 = db.Column(db.Numeric(10, 2), default=0.00)

    # NEW: Technical Parameters - total charge
    total_charge_nof = db.Column(db.Numeric(10, 2), default=0.00)
    total_charge_eaf2 = db.Column(db.Numeric(10, 2), default=0.00)
    total_charge_eaf3 = db.Column(db.Numeric(10, 2), default=0.00)

    yield_nof = db.Column(db.Numeric(5, 2), default=0.00)
    yield_eaf2 = db.Column(db.Numeric(5, 2), default=0.00)
    yield_eaf3 = db.Column(db.Numeric(5, 2), default=0.00)

    # Add these new columns:
    buckets_nof = db.Column(db.Integer, default=0)
    buckets_eaf2 = db.Column(db.Integer, default=18)
    buckets_eaf3 = db.Column(db.Integer, default=15)


class SteelMonthlyPlanningData(db.Model):
    __tablename__ = 'steel_monthly_planning_data'
    id = db.Column(db.Integer, primary_key=True)
    planning_date = db.Column(db.Date, unique=True, nullable=False)
    month_year = db.Column(db.String(30), nullable=False)
    
    cond_nof = db.Column(db.String(20), default='Normal')
    cond_eaf2 = db.Column(db.String(20), default='Normal')
    cond_eaf3 = db.Column(db.String(20), default='Normal')
    
    n_heat_nof = db.Column(db.Integer, default=0)
    n_heat_eaf2 = db.Column(db.Integer, default=0)
    n_heat_eaf3 = db.Column(db.Integer, default=0)
    n_heat_total = db.Column(db.Integer, default=0)
    
    steel_pr_nof = db.Column(db.Numeric(12, 2), default=0.0)
    steel_pr_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    steel_pr_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)
    steel_pr_total = db.Column(db.Numeric(12, 2), default=0.0)
    
    hm_req_nof = db.Column(db.Numeric(12, 2), default=0.0)
    hm_req_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    hm_req_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)
    hm_req_total = db.Column(db.Numeric(12, 2), default=0.0)
    
    dri_req_nof = db.Column(db.Numeric(12, 2), default=0.0)
    dri_req_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    dri_req_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)
    dri_req_total = db.Column(db.Numeric(12, 2), default=0.0)
    
    charge_nof = db.Column(db.Numeric(12, 2), default=0.0)
    charge_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    charge_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)
    charge_total = db.Column(db.Numeric(12, 2), default=0.0)

    # NEW COLUMNS ADDED TO MATCH OSP PAGE
    gpi_nof = db.Column(db.Numeric(12, 2), default=0.0)
    gpi_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    gpi_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)

    buckets_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    buckets_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)

    scrap_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    scrap_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)

    parsada_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    parsada_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)

    dri_fines_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    dri_fines_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)

    bucket_charge_eaf2 = db.Column(db.Numeric(12, 2), default=0.0)
    bucket_charge_eaf3 = db.Column(db.Numeric(12, 2), default=0.0)

    yield_nof = db.Column(db.Numeric(5, 2), default=0.0)
    yield_eaf2 = db.Column(db.Numeric(5, 2), default=0.0)
    yield_eaf3 = db.Column(db.Numeric(5, 2), default=0.0)



class OSPPlanningData(db.Model):
    __tablename__ = 'osp_planning_data'

    id = db.Column(db.Integer, primary_key=True)
    planning_date = db.Column(db.Date, nullable=False)
    month_year = db.Column(db.String(50), nullable=False)

    cond_nof = db.Column(db.String(50))
    cond_eaf2 = db.Column(db.String(50))
    cond_eaf3 = db.Column(db.String(50))

    heats_nof = db.Column(db.Float, default=0)
    heats_eaf2 = db.Column(db.Float, default=0)
    heats_eaf3 = db.Column(db.Float, default=0)
    heats_total = db.Column(db.Float, default=0)

    steel_nof = db.Column(db.Float, default=0)
    steel_eaf2 = db.Column(db.Float, default=0)
    steel_eaf3 = db.Column(db.Float, default=0)
    steel_total = db.Column(db.Float, default=0)

    hm_pct_nof = db.Column(db.Float, default=0)
    hm_pct_eaf2 = db.Column(db.Float, default=0)
    hm_pct_eaf3 = db.Column(db.Float, default=0)

    hm_req_nof = db.Column(db.Float, default=0)
    hm_req_eaf2 = db.Column(db.Float, default=0)
    hm_req_eaf3 = db.Column(db.Float, default=0)
    hm_req_total = db.Column(db.Float, default=0)

    dri_req_nof = db.Column(db.Float, default=0)
    dri_req_eaf2 = db.Column(db.Float, default=0)
    dri_req_eaf3 = db.Column(db.Float, default=0)
    dri_req_total = db.Column(db.Float, default=0)

    charge_nof = db.Column(db.Float, default=0)
    charge_eaf2 = db.Column(db.Float, default=0)
    charge_eaf3 = db.Column(db.Float, default=0)
    charge_total = db.Column(db.Float, default=0)

    gpi_nof = db.Column(db.Float, default=0)
    gpi_eaf2 = db.Column(db.Float, default=0)
    gpi_eaf3 = db.Column(db.Float, default=0)

    buckets_eaf2 = db.Column(db.Float, default=0)
    buckets_eaf3 = db.Column(db.Float, default=0)

    scrap_eaf2 = db.Column(db.Float, default=0)
    scrap_eaf3 = db.Column(db.Float, default=0)

    parsada_eaf2 = db.Column(db.Float, default=0)
    parsada_eaf3 = db.Column(db.Float, default=0)

    dri_fines_eaf2 = db.Column(db.Float, default=0)
    dri_fines_eaf3 = db.Column(db.Float, default=0)

    bucket_charge_eaf2 = db.Column(db.Float, default=0)
    bucket_charge_eaf3 = db.Column(db.Float, default=0)

    yield_nof = db.Column(db.Float, default=0)
    yield_eaf2 = db.Column(db.Float, default=0)
    yield_eaf3 = db.Column(db.Float, default=0)


class BFMonthlyPlanningData(db.Model):
    __tablename__ = 'bf_monthly_planning_data'
    
    # Primary Key - SQLAlchemy handles AUTO_INCREMENT automatically
    id = db.Column(db.Integer, primary_key=True)
    
    # Foreign Key linking to your existing Steel table date
    planning_date = db.Column(
        db.Date, 
        db.ForeignKey('steel_monthly_planning_data.planning_date', ondelete='CASCADE'), 
        unique=True, 
        nullable=False
    )
    
    # BF-1 Data
    bf1_status = db.Column(db.String(20), default='Normal')
    bf1_capacity = db.Column(db.Numeric(12, 2), default=0.0)
    bf1_pig_casting = db.Column(db.Numeric(12, 2), default=0.0)
    
    # BF-2 Data
    bf2_status = db.Column(db.String(20), default='Normal')
    bf2_capacity = db.Column(db.Numeric(12, 2), default=0.0)
    bf2_pig_casting = db.Column(db.Numeric(12, 2), default=0.0)
    
    sms2_transfer = db.Column(db.Numeric(12, 2), default=0.0)
    sms3_transfer = db.Column(db.Numeric(12, 2), default=0.0)
    
    # Calculated Production
    total_production = db.Column(db.Numeric(14, 2), default=0.0)
    bf_combined_total = db.Column(db.Numeric(14, 2), default=0.0)
    pig_combined_total = db.Column(db.Numeric(14, 2), default=0.0)


    # Add this to your db.py
class DriMonthly(db.Model):
    __tablename__ = 'dri_monthly'
    id = db.Column(db.Integer, primary_key=True)
    planning_date = db.Column(db.Date, db.ForeignKey('steel_monthly_planning_data.planning_date', ondelete='CASCADE'), unique=True, nullable=False)
    financial_year = db.Column(db.String(20), nullable=False)
    month_name = db.Column(db.String(15), nullable=False)
    
    # Unit 1
    dri1_shutdown = db.Column(db.Text) 
    dri1_k1 = db.Column(db.Numeric(12, 2), default=0.0)
    dri1_k2 = db.Column(db.Numeric(12, 2), default=0.0)
    dri1_k3 = db.Column(db.Numeric(12, 2), default=0.0)
    dri1_k4 = db.Column(db.Numeric(12, 2), default=0.0)
    dri1_k5 = db.Column(db.Numeric(12, 2), default=0.0)
    dri1_k6 = db.Column(db.Numeric(12, 2), default=0.0)
    dri1_total = db.Column(db.Numeric(14, 2), default=0.0)

    # Unit 2
    dri2_shutdown = db.Column(db.Text)
    dri2_k7 = db.Column(db.Numeric(12, 2), default=0.0)
    dri2_k8 = db.Column(db.Numeric(12, 2), default=0.0)
    dri2_k9 = db.Column(db.Numeric(12, 2), default=0.0)
    dri2_k10 = db.Column(db.Numeric(12, 2), default=0.0)
    dri2_total = db.Column(db.Numeric(14, 2), default=0.0)

    # Lumps (Snapshot from Steel Planning)
    lumps_nof = db.Column(db.Numeric(12, 2), default=0.0)
    lumps_eaf_ii = db.Column(db.Numeric(12, 2), default=0.0)
    lumps_eaf_iii = db.Column(db.Numeric(12, 2), default=0.0)
    lumps_total = db.Column(db.Numeric(14, 2), default=0.0)

# Add this to the bottom of your db.py
class CasterMonthPlan(db.Model):
    __tablename__ = 'caster_month_plan'
    
    id = db.Column(db.Integer, primary_key=True)
    fy_year = db.Column(db.String(10), nullable=False)        # e.g., "2026-2027"
    plan_month = db.Column(db.String(20), nullable=False)     # e.g., "May"
    shop_type = db.Column(db.String(10), nullable=False)      # "sms2" or "sms3"
    caster_type = db.Column(db.String(20), nullable=False)    # "billet", "combi", or "slab"
    sr_no = db.Column(db.Integer, nullable=False)             # Row sequence
    section_name = db.Column(db.String(100))                  
    grade_name = db.Column(db.String(100))                    
    customer_name = db.Column(db.String(100))                 
    plan_mt = db.Column(db.Numeric(12, 2), default=0.0)       
    
    # Audit columns
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
class KilnPlanning(db.Model):
    __tablename__ = 'kiln_planning'
    id          = db.Column(db.Integer, primary_key=True)
    month       = db.Column(db.String(20))      # e.g. "May"
    fin_year    = db.Column(db.Integer)          # e.g. 2026
    kiln_num    = db.Column(db.Integer)
    status      = db.Column(db.String(20))       # RUNNING / MAINTENANCE / SHUTDOWN
    camp_no     = db.Column(db.String(20))
    start_date  = db.Column(db.String(20))       # "YYYY-MM-DD"
    restart_est = db.Column(db.String(20))       # "YYYY-MM-DD" or None
    dri_planned = db.Column(db.Float, default=0)
    dri1_cap    = db.Column(db.Integer, default=350)
    dri2_cap    = db.Column(db.Integer, default=500)
    
class DriDailyPlan(db.Model):
    __tablename__ = 'dri_daily_plan'
    
    id = db.Column(db.Integer, primary_key=True)
    plan_date = db.Column(db.Date, nullable=False)
    target_type = db.Column(db.String(10), nullable=False) # 'ABP' ya 'OSP'
    
    k1 = db.Column(db.Numeric(12, 2), default=0.0)
    k2 = db.Column(db.Numeric(12, 2), default=0.0)
    k3 = db.Column(db.Numeric(12, 2), default=0.0)
    k4 = db.Column(db.Numeric(12, 2), default=0.0)
    k5 = db.Column(db.Numeric(12, 2), default=0.0)
    k6 = db.Column(db.Numeric(12, 2), default=0.0)
    k7 = db.Column(db.Numeric(12, 2), default=0.0)
    k8 = db.Column(db.Numeric(12, 2), default=0.0)
    k9 = db.Column(db.Numeric(12, 2), default=0.0)
    k10 = db.Column(db.Numeric(12, 2), default=0.0)
    
    remarks = db.Column(db.Text)
    
class DriMonthlyProdPlan(db.Model):
    __tablename__ = 'dri_monthly_prod_plan'
    
    id = db.Column(db.Integer, primary_key=True)
    financial_year = db.Column(db.String(20), nullable=False) # e.g., "2026 - 2027"
    target_type = db.Column(db.String(10), nullable=False)    # 'ABP' ya 'OSP'
    kiln_no = db.Column(db.Integer, nullable=False)           # 1 se 10 tak
    
    # 12 Months Data
    apr = db.Column(db.Numeric(12, 2), default=0.0)
    may = db.Column(db.Numeric(12, 2), default=0.0)
    jun = db.Column(db.Numeric(12, 2), default=0.0)
    jul = db.Column(db.Numeric(12, 2), default=0.0)
    aug = db.Column(db.Numeric(12, 2), default=0.0)
    sep = db.Column(db.Numeric(12, 2), default=0.0)
    oct = db.Column(db.Numeric(12, 2), default=0.0)
    nov = db.Column(db.Numeric(12, 2), default=0.0)
    dec = db.Column(db.Numeric(12, 2), default=0.0)
    jan = db.Column(db.Numeric(12, 2), default=0.0)
    feb = db.Column(db.Numeric(12, 2), default=0.0)
    mar = db.Column(db.Numeric(12, 2), default=0.0)
    
class DriDeviation(db.Model):
    __tablename__ = 'dri_deviation'
    
    id = db.Column(db.Integer, primary_key=True)
    ref_date = db.Column(db.Date, nullable=False)
    kiln_no = db.Column(db.Integer, nullable=False) # 1 to 10
    
    camp_day = db.Column(db.Integer, default=0)
    feed_rate = db.Column(db.Numeric(10, 2), default=0.0)
    target_abp = db.Column(db.Numeric(10, 2), default=0.0)
    target_osp = db.Column(db.Numeric(10, 2), default=0.0)
    actual_prdn = db.Column(db.Numeric(10, 2), default=0.0)
    f_loss_min = db.Column(db.Integer, default=0)
    avg_fe_m = db.Column(db.Numeric(5, 2), default=0.0)
    reason = db.Column(db.String(255), default="")

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), default='user') # 'user' or 'admin'
    status = db.Column(db.String(20), default='pending') # 'pending', 'approved', 'rejected'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)