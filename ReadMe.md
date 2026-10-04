## Reusevu - Vandy Student Marketplace

### Announcement

Hi. Searching for stuff from this chat is bad, especially on my laptop. I made something to view and search for stuff from here more easily. It's available at <https://reusevu.com/>

### Deploying

Production runs on Kamal behind the kamal-proxy on the server (shared with otherapp, so never reboot it). From a clean `main` that matches `origin/main`, with `KAMAL_REGISTRY_PASSWORD` exported and the Doppler CLI logged in:

```sh
kamal deploy -c config/deploy.backend.yml   # API + ingestion and polling workers
kamal deploy -c config/deploy.platform.yml  # app.reusevu.com
kamal deploy -c config/deploy.landing.yml   # reusevu.com
```

Images build locally and push to ghcr.io; containers fetch their config from Doppler at start. Roll back with `kamal rollback <version> -c <config>`.
