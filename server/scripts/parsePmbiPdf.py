"""
Script to parse 'server/data/Product List.pdf' into 'server/data/pmbi_full_catalog.csv'.
Extracts Drug Code, Generic Name, Unit Size, MRP, Therapeutic Group.
Excludes MRP <= 0 and non-medicine surgical/consumable categories.
"""

import pdfplumber
import re
import csv
import os

pdf_path = os.path.join(os.path.dirname(__file__), "../data/Product List.pdf")
output_csv_path = os.path.join(os.path.dirname(__file__), "../data/pmbi_full_catalog.csv")

clean_records = []
excluded_zero_mrp = 0
excluded_surgical = 0
total_rows = 0

print(f"Reading PDF from: {pdf_path}")
with pdfplumber.open(pdf_path) as pdf:
    for page_idx, page in enumerate(pdf.pages):
        tables = page.extract_tables()
        for table in tables:
            for row in table:
                if not row or len(row) < 6:
                    continue
                sr, drug_code, generic_name, unit_size, mrp_str, group = row[:6]
                if not sr or not drug_code or not generic_name:
                    continue
                sr_clean = str(sr).strip()
                if not sr_clean.isdigit():
                    continue
                
                total_rows += 1
                
                # Parse MRP
                mrp_clean = re.sub(r'[^\d.]', '', mrp_str or '')
                try:
                    mrp_val = float(mrp_clean) if mrp_clean else 0.0
                except ValueError:
                    mrp_val = 0.0
                
                group_clean = " ".join((group or "").split())
                generic_name_clean = " ".join((generic_name or "").split())
                unit_size_clean = " ".join((unit_size or "").split())
                drug_code_clean = str(drug_code).strip()
                
                # Exclude under-process items (MRP <= 0)
                if mrp_val <= 0:
                    excluded_zero_mrp += 1
                    continue
                
                # Exclude non-medicine surgical / consumable categories
                group_lower = group_clean.lower()
                if 'surgical' in group_lower or 'consumab' in group_lower:
                    excluded_surgical += 1
                    continue
                
                clean_records.append({
                    "Drug Code": drug_code_clean,
                    "Generic Name": generic_name_clean,
                    "Unit Size": unit_size_clean,
                    "MRP": f"{mrp_val:.2f}",
                    "Therapeutic Group": group_clean
                })

print(f"Extraction summary:")
print(f"  Total catalog rows in PDF: {total_rows}")
print(f"  Excluded (MRP <= 0): {excluded_zero_mrp}")
print(f"  Excluded (Surgical / Consumables): {excluded_surgical}")
print(f"  Clean pharmaceutical medicines kept: {len(clean_records)}")

# Write to intermediate CSV
with open(output_csv_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["Drug Code", "Generic Name", "Unit Size", "MRP", "Therapeutic Group"])
    writer.writeheader()
    writer.writerows(clean_records)

print(f"✔ Successfully saved clean catalog to {output_csv_path}")
