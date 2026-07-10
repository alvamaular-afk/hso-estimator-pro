#!/usr/bin/env python3
"""
RAB Export to Excel
Receives JSON via stdin, generates XLSX file, outputs file path via stdout.
"""
import json
import sys
import os
import tempfile

def main():
    try:
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            print(json.dumps({"status": "ERROR", "message": "No input"}))
            sys.exit(1)

        data = json.loads(raw_input)

        try:
            from openpyxl import Workbook
            from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
        except ImportError:
            print(json.dumps({
                "status": "ERROR", 
                "message": "openpyxl not installed. Run: pip install openpyxl"
            }))
            sys.exit(1)

        wb = Workbook()
        
        # ── Sheet 1: RAB Detail ───────────────────────────────
        ws1 = wb.active
        ws1.title = "RAB Detail"
        
        # Header styles
        header_font = Font(bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
        thin_border = Border(
            left=Side(style='thin'), right=Side(style='thin'),
            top=Side(style='thin'), bottom=Side(style='thin')
        )
        
        # Title
        ws1.merge_cells('A1:H1')
        ws1['A1'] = f"RENCANA ANGGARAN BIAYA (RAB)"
        ws1['A1'].font = Font(bold=True, size=16)
        ws1['A1'].alignment = Alignment(horizontal='center')
        
        project = data.get("project", {})
        ws1.merge_cells('A2:H2')
        ws1['A2'] = f"Proyek: {project.get('name', '')}"
        ws1['A2'].alignment = Alignment(horizontal='center')
        
        ws1.merge_cells('A3:H3')
        ws1['A3'] = f"Lokasi: {project.get('location', '')} | Klien: {project.get('clientName', '')}"
        ws1['A3'].alignment = Alignment(horizontal='center')
        
        # Column headers (row 5)
        headers = ["No", "WBS", "Uraian Pekerjaan", "Volume", "Sat", 
                   "Harga Material (Rp)", "Harga Upah (Rp)", "HPP Satuan (Rp)", "Jumlah HPP (Rp)"]
        for col, header in enumerate(headers, 1):
            cell = ws1.cell(row=5, column=col, value=header)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal='center', wrap_text=True)
            cell.border = thin_border
        
        # Data rows
        items = data.get("items", [])
        row_num = 6
        for idx, item in enumerate(items, 1):
            ws1.cell(row=row_num, column=1, value=idx).border = thin_border
            ws1.cell(row=row_num, column=2, value=item.get("wbsCode", "")).border = thin_border
            ws1.cell(row=row_num, column=3, value=item.get("uraian", "")).border = thin_border
            ws1.cell(row=row_num, column=4, value=item.get("volume", 0)).border = thin_border
            ws1.cell(row=row_num, column=5, value=item.get("satuan", "")).border = thin_border
            
            mat_cell = ws1.cell(row=row_num, column=6, value=item.get("hargaMaterial", 0))
            mat_cell.number_format = '#,##0'
            mat_cell.border = thin_border
            
            upah_cell = ws1.cell(row=row_num, column=7, value=item.get("hargaUpah", 0))
            upah_cell.number_format = '#,##0'
            upah_cell.border = thin_border
            
            hpp_cell = ws1.cell(row=row_num, column=8, value=item.get("hppSatuan", 0))
            hpp_cell.number_format = '#,##0'
            hpp_cell.border = thin_border
            hpp_cell.font = Font(bold=True)
            
            jml_cell = ws1.cell(row=row_num, column=9, value=item.get("jumlahHpp", 0))
            jml_cell.number_format = '#,##0'
            jml_cell.border = thin_border
            jml_cell.font = Font(bold=True)
            
            row_num += 1
        
        # Summary section
        row_num += 1
        total_hpp = data.get("totalHpp", 0)
        overhead_pct = data.get("overheadPercent", 10)
        overhead_amount = data.get("overheadAmount", 0)
        grand_total = data.get("grandTotal", 0)
        
        ws1.merge_cells(f'A{row_num}:H{row_num}')
        ws1.cell(row=row_num, column=1, value="Total HPP").font = Font(bold=True)
        ws1.cell(row=row_num, column=9, value=total_hpp).number_format = '#,##0'
        ws1.cell(row=row_num, column=9).font = Font(bold=True)
        ws1.cell(row=row_num, column=9).border = thin_border
        row_num += 1
        
        ws1.merge_cells(f'A{row_num}:H{row_num}')
        ws1.cell(row=row_num, column=1, value=f"Overhead & Profit ({overhead_pct}%)").font = Font(bold=True)
        ws1.cell(row=row_num, column=9, value=overhead_amount).number_format = '#,##0'
        ws1.cell(row=row_num, column=9).border = thin_border
        row_num += 1
        
        ws1.merge_cells(f'A{row_num}:H{row_num}')
        ws1.cell(row=row_num, column=1, value="GRAND TOTAL").font = Font(bold=True, size=12)
        grand_cell = ws1.cell(row=row_num, column=9, value=grand_total)
        grand_cell.number_format = '#,##0'
        grand_cell.font = Font(bold=True, size=12)
        grand_cell.fill = PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid")
        grand_cell.border = thin_border
        
        # Column widths
        ws1.column_dimensions['A'].width = 5
        ws1.column_dimensions['B'].width = 12
        ws1.column_dimensions['C'].width = 35
        ws1.column_dimensions['D'].width = 10
        ws1.column_dimensions['E'].width = 8
        ws1.column_dimensions['F'].width = 18
        ws1.column_dimensions['G'].width = 18
        ws1.column_dimensions['H'].width = 18
        ws1.column_dimensions['I'].width = 18
        
        # ── Sheet 2: Audit Log ────────────────────────────────
        ws2 = wb.create_sheet(title="Audit Log")
        audit_headers = ["Timestamp", "Query", "Context", "Matched", "Price", "Satuan", "Found", "Note"]
        for col, header in enumerate(audit_headers, 1):
            cell = ws2.cell(row=1, column=col, value=header)
            cell.font = header_font
            cell.fill = header_fill
            cell.border = thin_border
        
        for idx, log in enumerate(data.get("auditLog", []), 2):
            ws2.cell(row=idx, column=1, value=log.get("timestamp", "")).border = thin_border
            ws2.cell(row=idx, column=2, value=log.get("query", "")).border = thin_border
            ws2.cell(row=idx, column=3, value=log.get("context", "")).border = thin_border
            ws2.cell(row=idx, column=4, value=log.get("matched", "")).border = thin_border
            ws2.cell(row=idx, column=5, value=log.get("price", 0)).border = thin_border
            ws2.cell(row=idx, column=6, value=log.get("satuan", "")).border = thin_border
            ws2.cell(row=idx, column=7, value=str(log.get("found", ""))).border = thin_border
            ws2.cell(row=idx, column=8, value=log.get("note", "")).border = thin_border
        
        ws2.column_dimensions['A'].width = 20
        ws2.column_dimensions['B'].width = 25
        ws2.column_dimensions['C'].width = 15
        ws2.column_dimensions['D'].width = 30
        ws2.column_dimensions['E'].width = 12
        ws2.column_dimensions['F'].width = 10
        ws2.column_dimensions['G'].width = 8
        ws2.column_dimensions['H'].width = 40
        
        # Save to temp file
        output_dir = data.get("outputDir", tempfile.gettempdir())
        os.makedirs(output_dir, exist_ok=True)
        filename = data.get("filename", f"RAB_{project.get('name', 'export').replace(' ', '_')}.xlsx")
        filepath = os.path.join(output_dir, filename)
        wb.save(filepath)
        
        print(json.dumps({
            "status": "OK",
            "filepath": filepath,
            "filename": filename,
        }))
        
    except Exception as e:
        import traceback
        print(json.dumps({
            "status": "ERROR",
            "message": str(e),
            "traceback": traceback.format_exc(),
        }))
        sys.exit(1)

if __name__ == "__main__":
    main()
