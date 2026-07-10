#!/usr/bin/env python3
"""
CPM/PERT + Kurva S Wrapper
Receives JSON via stdin, calls cpm_engine, outputs JSON via stdout.

Input format:
{
  "rab_result": {
    "items": [
      {"wbs_code": "WBS-02A", "uraian": "...", "volume": 12, "satuan": "m3", "jumlah": 1230000}
    ]
  },
  "project_name": "string",
  "granularity": "weekly",
  "custom_durations": {"WBS-02A": 15}
}

Output format:
{
  "status": "OK",
  "cp_duration": 68.2,
  "total_duration": 68.2,
  "calendar_days": 80,
  "total_budget": 149410000,
  "number_of_activities": 15,
  "number_of_critical_activities": 12,
  "critical_path": [{"id": "...", "name": "...", "duration": 5.2}],
  "all_activities": [{...}],
  "kurva_s": {
    "granularity": "weekly",
    "points": [{"period": 0, "period_budget": 5000000, "cumulative_budget": 5000000, "progress_pct": 3.4}]
  }
}
"""
import json
import sys
import os

# Add skill paths
sys.path.insert(0, '/app/.user/skills/hso-scheduler/scripts')
sys.path.insert(0, '/app/.user/skills/rab-calculator/scripts')
sys.path.insert(0, '/app/.user/skills/pricelist/scripts')
sys.path.insert(0, '/app/.user/skills/ahsp-labor-coefficients/scripts')


def main():
    try:
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            print(json.dumps({"status": "ERROR", "message": "No input received"}))
            sys.exit(1)

        data = json.loads(raw_input)

        try:
            from cpm_engine import RABCPMIntegrator, KurvaSGenerator
        except ImportError as e:
            print(json.dumps({
                "status": "ERROR",
                "message": f"Failed to import cpm_engine: {str(e)}",
            }))
            sys.exit(1)

        rab_result = data.get("rab_result", {})
        project_name = data.get("project_name", "Proyek")
        granularity = data.get("granularity", "weekly")
        custom_durations = data.get("custom_durations")

        # Build CPM network from RAB
        integrator = RABCPMIntegrator()
        network = integrator.build_from_rab(
            rab_result=rab_result,
            project_name=project_name,
            custom_durations=custom_durations,
        )

        # Generate full report
        report = integrator.get_full_report(network)

        # Generate Kurva S
        try:
            ks_gen = KurvaSGenerator(network)
            kurva_s = ks_gen.generate(granularity)
        except Exception as e:
            kurva_s = {
                "granularity": granularity,
                "points": [],
                "error": str(e),
            }

        # Calculate calendar days
        total_dur = report.get("total_duration_work_days", 0)
        calendar_days = network.to_calendar_days(total_dur) if hasattr(network, 'to_calendar_days') else int(total_dur / 6 * 7)

        output = {
            "status": "OK",
            "cp_duration": report.get("critical_path_duration", 0),
            "total_duration": report.get("total_duration_work_days", 0),
            "calendar_days": calendar_days,
            "total_budget": report.get("total_budget", 0),
            "number_of_activities": report.get("number_of_activities", 0),
            "number_of_critical_activities": report.get("number_of_critical_activities", 0),
            "critical_path": report.get("critical_path", []),
            "all_activities": report.get("all_activities", []),
            "wbs_summary": report.get("wbs_summary", {}),
            "kurva_s": kurva_s,
        }

        print(json.dumps(output, ensure_ascii=False, default=str))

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
