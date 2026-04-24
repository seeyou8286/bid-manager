module.exports = {
  apps: [
    {
      name: "bid",
      script: "./bid.js",
      watch: false,
      restart_delay: 3000,
      max_restarts: 10,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      error_file: "./logs/bid-error.log",
      out_file: "./logs/bid-out.log",
    },
    {
      name: "bid-server",
      script: "./server.js",
      watch: false,
      restart_delay: 3000,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      error_file: "./logs/server-error.log",
      out_file: "./logs/server-out.log",
    },
    {
      name: "price-monitor",
      script: "./price-monitor.js",
      watch: false,
      restart_delay: 5000,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      error_file: "./logs/monitor-error.log",
      out_file: "./logs/monitor-out.log",
    },
  ],
};
