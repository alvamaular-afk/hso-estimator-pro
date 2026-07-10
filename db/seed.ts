import { getDb } from "../api/queries/connection";
import { projects, rabVersions, rabItems } from "./schema";

async function seed() {
  const db = getDb();

  // Insert project
  const proj = await db.insert(projects).values({
    userId: 1,
    name: "Rumah Tinggal Ibu Kurnia",
    location: "Depok, Jawa Barat",
    clientName: "Ibu Kurnia",
    description: "Renovasi rumah tinggal 2 lantai",
    status: "active",
  });
  const projectId = Number(proj[0].insertId);

  // Insert RAB version
  const rab = await db.insert(rabVersions).values({
    projectId,
    version: 1,
    versionName: "v1.0",
    totalHpp: 86523088,
    overheadPercent: 10,
    overheadAmount: 8652309,
    grandTotal: 95175397,
    status: "draft",
  });
  const rabVersionId = Number(rab[0].insertId);

  // Insert items
  const items = [
    { wbs: "WBS-02A", u: "Pekerjaan Pilecap", v: 12, s: "m3", mat: 4872342, upah: 2088147, hpp: 6960489, jml: 83525868 },
    { wbs: "WBS-03A", u: "Pekerjaan Dinding Hebel", v: 50, s: "m2", mat: 41208, upah: 17669, hpp: 58877, jml: 2943850 },
    { wbs: "WBS-04A", u: "Pekerjaan Keramik 40x40", v: 30, s: "m2", mat: 105000, upah: 45000, hpp: 150000, jml: 4500000 },
    { wbs: "WBS-05A", u: "Pekerjaan Baja Ringan", v: 40, s: "m2", mat: 70000, upah: 30000, hpp: 100000, jml: 4000000 },
    { wbs: "WBS-06A", u: "Instalasi Titik Lampu", v: 10, s: "titik", mat: 70000, upah: 30000, hpp: 100000, jml: 1000000 },
  ];

  for (const it of items) {
    await db.insert(rabItems).values({
      rabVersionId, wbsCode: it.wbs, uraian: it.u, volume: it.v, satuan: it.s,
      hargaMaterial: it.mat, hargaUpah: it.upah, hppSatuan: it.hpp, jumlahHpp: it.jml,
    });
  }

  console.log("OK! Project:", projectId, "RAB:", rabVersionId);
}

seed().catch(console.error);
