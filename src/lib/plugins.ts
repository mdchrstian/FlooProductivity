// Increment 6: category plugins. A ready-made category the user installs from a catalog;
// every Activity created in it starts with the plugin's breakdown parts.
// Parts are chosen by key on the server, so the client can never send its own list.
export const categoryPlugins = {
  proyek: {
    name: "Proyek",
    description: "Tugas besar, capstone, atau proyek tim",
    parts: ["Perencanaan", "Pengerjaan", "Pengujian", "Presentasi"],
  },
  organisasi: {
    name: "Organisasi",
    description: "Himpunan, UKM, atau komunitas",
    parts: ["Rapat rutin", "Program kerja", "Administrasi"],
  },
  lomba: {
    name: "Lomba",
    description: "Kompetisi sebagai peserta",
    parts: ["Pendaftaran", "Proposal", "Pengerjaan karya", "Final"],
  },
  magang: {
    name: "Magang",
    description: "Kerja praktik atau internship",
    parts: ["Lamaran", "Orientasi", "Laporan mingguan", "Laporan akhir"],
  },
} as const;
export type PluginKey = keyof typeof categoryPlugins;
export const pluginKeys = Object.keys(categoryPlugins) as [
  PluginKey,
  ...PluginKey[],
];
