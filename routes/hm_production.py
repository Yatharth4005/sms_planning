from flask import Blueprint, render_template

# Blueprint with url_prefix so it doesn't clash with app.py routes
hm_production_bp = Blueprint('hm_production', __name__, url_prefix='/hm_production')

@hm_production_bp.route('/')
def hm_production():
    return render_template('hm_production.html', title="HOT METAL Production Analysis")