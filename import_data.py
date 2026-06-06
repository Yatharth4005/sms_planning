import pandas as pd
from app import app, db, SectionMaster
import os
import numpy as np

def import_excel():
    # EXACT name from your screenshot
    file_name = 'section.xlsx' 
    
    # Check if the file exists in the folder
    if not os.path.exists(file_name):
        print(f"Error: '{file_name}' not found. Current folder files are:")
        print(os.listdir('.')) # This will show you what Python actually sees
        return

    # Use read_excel for .xlsx files (requires 'openpyxl' library)
    try:
        df = pd.read_excel(file_name)
    except Exception as e:
        print(f"Error reading Excel file: {e}")
        return
    
    # Clean data: Replace empty cells (NaN) with None for PostgreSQL
    df = df.replace({np.nan: None})

    with app.app_context():
        print("Ensuring table 'section_master' exists...")
        db.create_all() 

        for _, row in df.iterrows():
            section = SectionMaster(
                shop=row['Shop'],
                caster=row['Caster'],
                strand=row['Strand'],
                material_grade=row['Material /Grade'],
                size_description=row['Size (width mm* Thickness mm)'],
                thickness_mm=row['Thickness (MM)'],
                speed_mpm=row['Speed (Meter/minute)'],
                throughput_tph=row['Throughput (TPH)'],
                sect_change_time_min=row['Section Change Time (Min)'],
                seq_startup_time_min=row['Seq Start up time (Min)'],
                process_route=row['Process Route (VD/NVD/RH)'],
                planned_maint_weekly_min=row['Planned Maintenance Scheduled (Weekly) Minutes'],
                unplanned_maint_weekly_min=row['Unplanned Maintenance Schedules (Weekly Minutes)'],
                yield_percent=row['Yield %'],
                seq_length_heats=row['Seq Length (No of Heats)'],
                min_batch_size_mt=row.get('Minimum batch Size (MT)\n1 Heat'),
                max_batch_size_mt=row.get('Maximum batch Size (MT)\n1 Heat')
            )
            db.session.add(section)
        
        db.session.commit()
        print("Data Imported Successfully into PostgreSQL!")

if __name__ == "__main__":
    import_excel()

       