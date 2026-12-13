# GitHub Pages deployment

The public repository `joykna64-cloud/boichart` has been created. It is
currently empty. After the project files are pushed to `main`, the workflow
publishes the static BoiChart pages to GitHub Pages.
The deployment artifact contains only the web app and logo; it excludes the
Python MT5 bridge, its dependencies, and local development files.

## Required GitHub setup

1. Push this project to the `main` branch of
   `https://github.com/joykna64-cloud/boichart`.
2. In the repository, open **Settings → Pages** and set the build and deployment
   source to **GitHub Actions**.
3. Configure `boichart.com` as the Pages custom domain if GitHub has not already
   picked it up from `CNAME`, then enable HTTPS after DNS has propagated.
4. At the domain registrar, point `boichart.com` and optionally `www` to the
   GitHub Pages DNS records shown in GitHub's Pages settings.

## Google sign-in

The local `firebase-config.js` matches the registered web app configuration in
Firebase project `boichart-168`. Add `boichart.com` (and `www` if used) to
Firebase Authentication's authorized domains before testing sign-in on the
deployed site. If the earlier API-key error persists, check the API key's
Google Cloud restrictions rather than replacing it with an unverified key.

## MT5 data

GitHub Pages hosts only the web app. To show live MT5 data, run the local
read-only bridge on the computer with the MT5 terminal. The bridge allows
requests from `https://boichart.com` and `https://www.boichart.com`, so pages
served from those origins can read the quotes and closed-position history
exposed by that local bridge. The bridge is not hosted by GitHub Pages.
