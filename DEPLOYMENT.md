# Access UA deployment

This repository is based on [Browser SQLite Editor](https://github.com/felix-huber/browser-sqlite-editor) at commit `7c4f8678bc9176eefca1e368b40f60847eaf5584`. The upstream MIT license is retained in `LICENSE`.

The `main` branch is built by `.github/workflows/pages.yml` for the `/access/` base path. In **Settings → Pages**, select **GitHub Actions** as the build and deployment source. The site URL is <https://kosachevlad.github.io/access/>.

To update from upstream in a local checkout, add its remote:

```sh
git remote add upstream https://github.com/felix-huber/browser-sqlite-editor.git
git fetch upstream
```

Review upstream changes before merging them into the localized version. The repository was created as a standalone GitHub repository, so GitHub does not label it as a fork.
