module.exports = {
  apps: [
    {
      name: "it-dashboard",

      // path ke Next.js binary
      script: "node_modules/next/dist/bin/next",

      // command start
      args: "start -p 3000",

      // working directory (WAJIB biar ga error)
      cwd: "D:/IT_Budgeting/Aplikasi/it-dashboard",

      // auto restart kalau crash
      autorestart: true,

      // restart kalau memory > 1GB (optional)
      max_memory_restart: "1G",

      // environment
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};