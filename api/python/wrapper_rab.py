#!/usr/bin/env python3
"""
RAB Calculator Wrapper
Receives JSON via stdin, calls rab_calculator, outputs JSON via stdout.

Input format:
{
  "project_name": "string",
  "location": "string",
  "client_name": "string",
  "overhead_percent": 10,
  "boq": [
    {
      "wbs_code": "WBS-02A",
      "uraian": "Pekerjaan Pilecap",
      "volume": 12,
      "satuan": "m3",
      "spec": {...}
    }
  ]
}

Output format:
{
  "status": "OK",
  "items": [...],
  "total_hpp": 1234567,
  "overhead_percent": 10,
  "overhead_amount": 123456,
  "grand_total": 1358023,
  "audit_log": [...]
}
"""
import json
import sys
import os

# Add skill paths
_scripts_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(_scripts_dir, '..', '..', '..',
                'app', '.user', 'skills', 'rab-calculator', 'scripts'))
sys.path.insert(0, os.path.join(_scripts_dir, '..', '..', '..',
                'app', '.user', 'skills', 'pricelist', 'scripts'))
sys.path.insert(0, os.path.join(_scripts_dir, '..', '..', '..',
                'app', '.user', 'skills', 'ahsp-labor-coefficients', 'scripts'))

# Also try direct paths for container environment
sys.path.insert(0, '/app/.user/skills/rab-calculator/scripts')
sys.path.insert(0, '/app/.user/skills/pricelist/scripts')
sys.path.insert(0, '/app/.user/skills/ahsp-labor-coefficients/scripts')


def main():
    try:
        # Read input JSON from stdin
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            print(json.dumps({"status": "ERROR", "message": "No input received"}))
            sys.exit(1)

        data = json.loads(raw_input)

        # Import rab_calculator
        try:
            from rab_calculator import (
                calculate_rab_from_template,
                RABProjectInput,
                _clear_audit_log,
                _get_audit_log,
            )
        except ImportError as e:
            print(json.dumps({
                "status": "ERROR",
                "message": f"Failed to import rab_calculator: {str(e)}",
                "pythonpath": sys.path,
            }))
            sys.exit(1)

        # Build project input
        boq_items = []
        for item in data.get("boq", []):
            boq_items.append({
                "wbs_code": item["wbs_code"],
                "uraian": item.get("uraian", ""),
                "volume": float(item.get("volume", 0)),
                "satuan": item.get("satuan", "m3"),
                "spec": item.get("spec", {}),
            })

        # RABProjectInput fields: project_id, tanggal, spec_override, material_preferences, boq
        spec_override = {}
        if "overhead_percent" in data:
            spec_override["overhead_percent"] = float(data["overhead_percent"])

        project = RABProjectInput(
            project_id=data.get("project_name", "Proyek"),
            tanggal=data.get("tanggal", ""),
            spec_override=spec_override,
            boq=boq_items,
        )

        # Clear audit log before calculation
        _clear_audit_log()

        # Run calculation
        result = calculate_rab_from_template(project)

        # Get audit log
        audit_log = _get_audit_log()

        # Transform result to consistent output format
        items_out = []
        for item in result.get("items", []):
            detail = item.get("detail", {})
            harga_satuan = item.get("harga_satuan", 0)
            jumlah = item.get("jumlah", 0)

            # Try to extract material/upah split from detail if available
            # Otherwise use harga_satuan as combined HPP
            mat_cost = detail.get("material_cost", 0) or detail.get("harga_material", 0)
            upah_cost = detail.get("labor_cost", 0) or detail.get("harga_upah", 0)

            if mat_cost == 0 and upah_cost == 0:
                # No split available - use harga_satuan as combined HPP
                # Split 70/30 as rough estimate (material/upah)
                mat_cost = round(harga_satuan * 0.7)
                upah_cost = round(harga_satuan * 0.3)

            items_out.append({
                "wbs_code": item.get("wbs_code", ""),
                "uraian": item.get("uraian", ""),
                "volume": item.get("volume", 0),
                "satuan": item.get("satuan", ""),
                "harga_material": mat_cost,
                "harga_upah": upah_cost,
                "hpp_satuan": harga_satuan,
                "jumlah_hpp": jumlah,
                "verification": detail.get("verification", ""),
                "material_detail": detail.get("materials", {}),
            })

        total_harga = result.get("total_harga_satuan", 0)
        overhead_pct = result.get("overhead_percent", 10)
        total_dengan_overhead = result.get("total_dengan_overhead", total_harga * (1 + overhead_pct / 100))
        overhead_amount = total_dengan_overhead - total_harga

        output = {
            "status": result.get("status", "OK"),
            "items": items_out,
            "total_hpp": total_harga,
            "overhead_percent": overhead_pct,
            "overhead_amount": overhead_amount,
            "grand_total": total_dengan_overhead,
            "audit_log": audit_log,
            "errors": result.get("errors", []),
        }

        print(json.dumps(output, ensure_ascii=False))

    except Exception as e:
        import traceback
        print(json.dumps({
            "status": "ERROR",
            "message": str(e),
            "traceback": traceback.format_exc(),
        }, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
