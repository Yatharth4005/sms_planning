from flask import Blueprint, render_template, request, redirect, url_for, session, flash, jsonify, current_app
from db import db, User
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from itsdangerous import URLSafeTimedSerializer, SignatureExpired, BadSignature

auth_bp = Blueprint('auth', __name__)

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session or session.get('role') != 'admin':
            flash("You do not have permission to access this page.", "danger")
            return redirect(url_for('dashboard'))
        return f(*args, **kwargs)
    return decorated_function

@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))

    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '')

        if not email or not password:
            flash("Please enter both email and password.", "warning")
            return render_template('login.html', title="Login")

        user = User.query.filter_by(email=email).first()

        if user and check_password_hash(user.password_hash, password):
            if user.status == 'pending':
                flash("Your registration request is pending admin approval.", "info")
                return render_template('login.html', title="Login")
            elif user.status == 'rejected':
                flash("Your registration request was rejected. Please contact the administrator.", "danger")
                return render_template('login.html', title="Login")
            
            # Approved user/admin
            session['user_id'] = user.id
            session['email'] = user.email
            session['role'] = user.role
            flash(f"Welcome back, {user.email}!", "success")
            return redirect(url_for('dashboard'))
        else:
            flash("Invalid email or password.", "danger")
            
    return render_template('login.html', title="Login")

@auth_bp.route('/register', methods=['GET', 'POST'])
def register():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))

    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '')
        confirm_password = request.form.get('confirm_password', '')

        if not email or not password:
            flash("Please fill in all fields.", "warning")
            return render_template('register.html', title="Register")

        if not email.endswith('@jindalsteel.in'):
            flash("Registration is only allowed for @jindalsteel.in emails.", "danger")
            return render_template('register.html', title="Register")

        if password != confirm_password:
            flash("Passwords do not match.", "danger")
            return render_template('register.html', title="Register")

        existing_user = User.query.filter_by(email=email).first()
        if existing_user:
            flash("Email is already registered. Try logging in.", "warning")
            return redirect(url_for('auth.login'))

        # Create pending user
        new_user = User(
            email=email,
            password_hash=generate_password_hash(password),
            role='user',
            status='pending'
        )
        db.session.add(new_user)
        db.session.commit()
        flash("Registration request sent successfully! Please wait for admin approval.", "success")
        return redirect(url_for('auth.login'))

    return render_template('register.html', title="Register")

@auth_bp.route('/forgot-password', methods=['GET', 'POST'])
def forgot_password():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))

    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        if not email:
            flash("Please enter your email address.", "warning")
            return render_template('forgot_password.html', title="Forgot Password")

        user = User.query.filter_by(email=email).first()
        if user:
            if user.status != 'approved':
                flash("This account is not approved yet. Please contact your administrator.", "warning")
                return render_template('forgot_password.html', title="Forgot Password")

            # Generate token
            serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
            token = serializer.dumps(email, salt='password-reset-salt')
            reset_url = url_for('auth.reset_password', token=token, _external=True)

            flash("Password reset link generated successfully!", "success")
            return render_template('forgot_password.html', title="Forgot Password", reset_url=reset_url, email=email)
        else:
            flash("No account found with that email address.", "danger")

    return render_template('forgot_password.html', title="Forgot Password")

@auth_bp.route('/reset-password/<token>', methods=['GET', 'POST'])
def reset_password(token):
    if 'user_id' in session:
        return redirect(url_for('dashboard'))

    serializer = URLSafeTimedSerializer(current_app.config['SECRET_KEY'])
    try:
        email = serializer.loads(token, salt='password-reset-salt', max_age=3600)  # 1 hour validity
    except SignatureExpired:
        flash("The reset link has expired. Please request a new one.", "danger")
        return redirect(url_for('auth.forgot_password'))
    except BadSignature:
        flash("Invalid reset link. Please request a new one.", "danger")
        return redirect(url_for('auth.forgot_password'))

    user = User.query.filter_by(email=email).first()
    if not user:
        flash("User not found.", "danger")
        return redirect(url_for('auth.forgot_password'))

    if request.method == 'POST':
        password = request.form.get('password', '')
        confirm_password = request.form.get('confirm_password', '')

        if not password or not confirm_password:
            flash("Please fill in all fields.", "warning")
            return render_template('reset_password.html', title="Reset Password", token=token)

        if password != confirm_password:
            flash("Passwords do not match.", "danger")
            return render_template('reset_password.html', title="Reset Password", token=token)

        # Update password
        user.password_hash = generate_password_hash(password)
        db.session.commit()
        flash("Your password has been reset successfully. You can now log in.", "success")
        return redirect(url_for('auth.login'))

    return render_template('reset_password.html', title="Reset Password", token=token)

@auth_bp.route('/logout')
def logout():
    session.clear()
    flash("You have been logged out.", "success")
    return redirect(url_for('auth.login'))

@auth_bp.route('/admin/users', methods=['GET'])
@admin_required
def admin_users():
    pending_users = User.query.filter_by(status='pending').order_by(User.created_at.desc()).all()
    approved_users = User.query.filter_by(status='approved').filter(User.email != 'lalit.goyal@jindalsteel.in').order_by(User.created_at.desc()).all()
    rejected_users = User.query.filter_by(status='rejected').order_by(User.created_at.desc()).all()
    return render_template('admin_users.html', title="Manage Users", 
                           pending_users=pending_users, 
                           approved_users=approved_users,
                           rejected_users=rejected_users)

@auth_bp.route('/admin/users/approve/<int:user_id>', methods=['POST'])
@admin_required
def approve_user(user_id):
    user = User.query.get_or_404(user_id)
    user.status = 'approved'
    db.session.commit()
    flash(f"User {user.email} has been approved successfully.", "success")
    return redirect(url_for('auth.admin_users'))

@auth_bp.route('/admin/users/reject/<int:user_id>', methods=['POST'])
@admin_required
def reject_user(user_id):
    user = User.query.get_or_404(user_id)
    user.status = 'rejected'
    db.session.commit()
    flash(f"User {user.email} has been rejected.", "warning")
    return redirect(url_for('auth.admin_users'))

@auth_bp.route('/admin/users/change_role/<int:user_id>', methods=['POST'])
@admin_required
def change_role(user_id):
    user = User.query.get_or_404(user_id)
    new_role = request.form.get('role', 'user')
    if new_role in ['admin', 'user']:
        user.role = new_role
        db.session.commit()
        flash(f"User {user.email}'s role updated to {new_role}.", "success")
    else:
        flash("Invalid role specified.", "danger")
    return redirect(url_for('auth.admin_users'))
