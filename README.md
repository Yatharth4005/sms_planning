# Jindal Steel & Power Ltd. - SMS Planning Terminal

Welcome to the **Jindal Steel & Power Ltd. SMS Planning Terminal** — an internal enterprise web application designed to optimize Steel Melting Shop (SMS) planning, Blast Furnace logistics, DRI production scheduling, and Caster routing operations. 

Equipped with an integrated linear programming optimization solver, the application allows engineers and administrators to plan daily and monthly operations, analyze production deviations, and manage production settings efficiently.

---

## 🚀 Key Features

* **SMS Dashboard**: Live status of steel output, hot metal requirements, and DRI feedstock consumption.
* **Caster Planning (Daily & Monthly)**: Configure strand settings, throughputs, maintenance intervals, and casting sequencing (billet, slab, combi).
* **Blast Furnace & DRI Iron Zone**: Track and schedule hot metal transfers, pig casting capacity, and daily/yearly kiln status.
* **Linear Programming Solver**: An integrated mathematical optimization module (`PuLP` solver) to optimize caster sequences and furnace loads.
* **Access Control Administration**: A dedicated panel for managing user registration requests, including approvals, rejections, and role promotions.

---

## 🛠️ Technology Stack

* **Backend Framework**: Python 3.11 with [Flask](https://flask.palletsprojects.com/)
* **ORM & Database**: [Flask-SQLAlchemy](https://flask-sqlalchemy.palletsprojects.com/) with a **PostgreSQL** relational database
* **Optimization Library**: [PuLP](https://coin-or.github.io/pulp/) (Linear Programming modeler)
* **Ingestion Library**: Pandas & OpenPyXL (for importing data from Excel)
* **Frontend styling**: Bootstrap 5, FontAwesome icons, Custom Vanilla CSS, and dynamic client-side JS

---

## 🔑 Authentication & Admin Approval System

For security, the application includes a closed registration flow:
1. **Redirection**: All planning routes are protected. Unauthenticated visitors are automatically routed to the login page.
2. **Access Requests**: New users register using their official `@jindalsteel.in` email address. Their status is set to `pending` by default.
3. **Admin Verification**: Registered administrators review access requests in the **Manage Users** dashboard. They can:
   * **Approve** a user (granting them system access).
   * **Reject / Revoke** a user's access.
   * **Promote / Demote** approved accounts to the `admin` role.

### Seeding Default Admin Credentials
Upon the first database initialization, the following administrative account is automatically seeded:
* **Username/Email**: `lalit.goyal@jindalsteel.in`
* **Password**: `SMSPlanning@2026`

---

## 📁 Project Directory Structure

```text
sms_planning/
│
├── app.py                  # Application Entrypoint (Flask configuration, DB Context)
├── db.py                   # SQLAlchemy Database Models (User, Planning, SectionMaster, etc.)
├── import_data.py          # Data ingestion script to load 'section.xlsx' configurations
├── section.xlsx            # Master Excel file containing section config & specifications
│
├── routes/                 # Blueprint Route Handlers
│   ├── auth_routes.py      # Authentication & User Management (Approve/Reject/Promote)
│   ├── caster_routes.py    # Daily & Monthly Caster scheduling routes
│   ├── solver_routes.py    # PuLP optimizer integration logic
│   └── ...                 # Additional blast furnace, kiln, and production routes
│
├── templates/              # HTML layout files (Jinja2 templates)
│   ├── base.html           # Main template containing sidebar navigation & layouts
│   ├── login.html          # Clean Full-screen Sign In Portal
│   ├── register.html       # Sign Up request page
│   ├── admin_users.html    # User administration panel
│   └── ...                 # Feature specific templates (osp.html, solver.html, etc.)
│
└── static/                 # Static Assets
    ├── css/                # Custom CSS files (style.css, dashboard.css)
    └── js/                 # Interactive client scripts (script.js, dashboard.js)
```

---

## 🏃 Run the Project Locally

Follow these instructions to set up the workspace and start the terminal on your local environment:

### Step 1: Set Up Python Virtual Environment
Open your terminal in the `sms_planning` root directory and activate the virtual environment:
```powershell
# In PowerShell:
.\venv\Scripts\Activate.ps1

# In standard Command Prompt (cmd):
venv\Scripts\activate.bat
```

### Step 2: Configure the Database
The database URL is managed via environment variables. By default, it looks for `DATABASE_URL`. If not set, it defaults to the local Dockerized Postgres database mapping:
`postgresql://samayak:samayak@localhost:5432/steel_plant_planning`

Make sure the PostgreSQL instance is running before launching the server.

### Step 3: Ingest Section Master Data
To pre-load section master specifications from `section.xlsx` into the database:
```powershell
python import_data.py
```

### Step 4: Run the Flask Application
Start the development server with:
```powershell
python app.py
```
* **Local Access URL**: [http://localhost:5019](http://localhost:5019)
* **Debug Mode**: Enabled by default (auto-reloads on file changes).
