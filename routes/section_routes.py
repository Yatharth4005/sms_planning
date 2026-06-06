from flask import Blueprint, render_template, request, jsonify
from db import db, SectionMaster
from sqlalchemy import func

section_bp = Blueprint('section', __name__)

@section_bp.route('/section_master')
def section_master():
    return render_template('section_master.html', title="Section Master")

@section_bp.route('/api/get_sections', methods=['GET'])
def get_sections():
    sections = SectionMaster.query.order_by(SectionMaster.id.desc()).all()
    output = []
    for s in sections:
        output.append({
            "id": s.id, "shop": s.shop, "caster": s.caster, "strand": s.strand,
            "grade": s.material_grade, "size": s.size_description, 
            "thickness": float(s.thickness_mm or 0), "speed": float(s.speed_mpm or 0), 
            "tph": float(s.throughput_tph or 0), "change": s.sect_change_time_min, 
            "startup": s.seq_startup_time_min, "route": s.process_route, 
            "planned": s.planned_maint_weekly_min, "unplanned": s.unplanned_maint_weekly_min, 
            "yield": float(s.yield_percent or 0), "seq": s.seq_length_heats, 
            "min_batch": float(s.min_batch_size_mt or 0), "max_batch": float(s.max_batch_size_mt or 0)
        })
    return jsonify(output)

@section_bp.route('/api/add_section', methods=['POST'])
def add_section():
    data = request.json
    new_sec = SectionMaster(
        shop=data['shop'], caster=data['caster'], strand=data['strand'],
        material_grade=data['grade'], size_description=data['size'],
        thickness_mm=data['thickness'], speed_mpm=data['speed'],
        throughput_tph=data['tph'], sect_change_time_min=data['change'],
        seq_startup_time_min=data['startup'], process_route=data['route'],
        planned_maint_weekly_min=data['planned'], unplanned_maint_weekly_min=data['unplanned'],
        yield_percent=data['yield'], seq_length_heats=data['seq'],
        min_batch_size_mt=data['min'], max_batch_size_mt=data['max']
    )
    db.session.add(new_sec)
    db.session.commit()
    return jsonify({"success": True})

@section_bp.route('/api/delete_section/<int:id>', methods=['DELETE'])
def delete_section(id):
    section = SectionMaster.query.get_or_404(id)
    db.session.delete(section)
    db.session.commit()
    return jsonify({"success": True})

@section_bp.route('/api/update_section/<int:id>', methods=['PUT'])
def update_section(id):
    data = request.json
    section = SectionMaster.query.get_or_404(id)
    section.shop = data.get('shop')
    section.caster = data.get('caster')
    section.strand = data.get('strand')
    section.material_grade = data.get('grade')
    section.size_description = data.get('size')
    section.thickness_mm = data.get('thickness')
    section.speed_mpm = data.get('speed')
    section.throughput_tph = data.get('tph')
    section.sect_change_time_min = data.get('change')
    section.seq_startup_time_min = data.get('startup')
    section.process_route = data.get('route')
    section.planned_maint_weekly_min = data.get('planned')
    section.unplanned_maint_weekly_min = data.get('unplanned')
    section.yield_percent = data.get('yield')
    section.seq_length_heats = data.get('seq')
    section.min_batch_size_mt = data.get('min')
    section.max_batch_size_mt = data.get('max')
    db.session.commit()
    return jsonify({"success": True})

@section_bp.route('/api/get_filtered_sections', methods=['GET'])
def get_filtered_sections():
    shop_param = request.args.get('shop', '').strip()
    caster_param = request.args.get('caster', '').strip()

    if not shop_param or not caster_param:
        return jsonify([])

    # CHANGE: Use == for Shop to ensure exact unit separation
    # Keep ilike for Caster to handle "Billet" vs "Billet Caster"
    query = db.session.query(SectionMaster.size_description).filter(
        func.lower(SectionMaster.shop) == shop_param.lower(),
        func.lower(SectionMaster.caster).ilike(f"%{caster_param.lower()}%")
    ).distinct()

    results = query.all()
    sizes = [r[0] for r in results if r[0]]
    return jsonify(sizes)

@section_bp.route('/api/get_filtered_grades', methods=['GET'])
def get_filtered_grades():
    shop = request.args.get('shop', '').strip()
    caster = request.args.get('caster', '').strip()
    section = request.args.get('section', '').strip()

    if not all([shop, caster, section]):
        return jsonify([])

    query = db.session.query(SectionMaster.material_grade).filter(
        func.lower(SectionMaster.shop) == shop.lower(),
        func.lower(SectionMaster.caster).ilike(f"%{caster.lower()}%"),
        func.lower(SectionMaster.size_description) == section.lower()
    ).distinct()

    results = query.all()
    return jsonify([r[0] for r in results if r[0]])

# FIXED INDENTATION FOR THROUGHPUT API
@section_bp.route('/api/get_throughput', methods=['GET'])
def get_throughput():
    shop = request.args.get('shop', '').strip()
    caster = request.args.get('caster', '').strip()
    section = request.args.get('section', '').strip()
    grade = request.args.get('grade', '').strip()

    if not all([shop, caster, section, grade]):
        return jsonify({"throughput": 0, "change_time": 0, "startup_time": 0})

    record = SectionMaster.query.filter(
        func.lower(SectionMaster.shop) == shop.lower(),
        func.lower(SectionMaster.caster).ilike(f"%{caster.lower()}%"),
        func.lower(SectionMaster.size_description) == section.lower(),
        func.lower(SectionMaster.material_grade) == grade.lower()
    ).first()

    return jsonify({
        "throughput": record.throughput_tph if record else 0,
        "change_time": record.sect_change_time_min if record else 0,
        "startup_time": record.seq_startup_time_min if record else 0
    })