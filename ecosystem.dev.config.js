// Dev site: a production build of the `dev` checkout, so it behaves like the
// live site, with its own secrets and database from .env.development.local.
module.exports = {
  apps: [
    {
      name: "polla-dev",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3001 -H 127.0.0.1",
      node_args: "--env-file=.env.development.local",
      cwd: __dirname,
      env: { NODE_ENV: "production" },
      restart_delay: 2000,
      max_restarts: 10,
    },
  ],
};
