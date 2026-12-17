# Putting Reclaim online for testing

Reclaim runs as **one web service on Render's free plan**: the same server shows the website and runs the Python image matching, at one address such as `https://reclaim-xxxx.onrender.com`. The setup files are already in the repository:

| File | What it does |
| --- | --- |
| `Dockerfile` | Builds the React website, then packages it with the Python server (and ExifTool). |
| `render.yaml` | Tells Render to run that as a free web service and which two settings to ask you for. |
| `.github/workflows/check.yml` | The `docker` check builds the image and starts it on every pull request, so a broken build is caught before it reaches Render. |

## Before you start

- **Use sample images only.** This is a prototype. Uploaded images are held in memory and not saved, but they do travel over the internet to the server. Tell testers not to upload real or intimate images.
- **Get a new Unsplash key.** The current one was pasted in Slack and chat. In the Unsplash developer dashboard, create a new key (or regenerate the old one). You'll paste it into Render, never into the code.
- **Choose a test password.** Testers type it to open the site. Share the link and the password in separate messages.

## Steps (about 15 minutes, most of it waiting)

1. **Make sure the setup is on `main`.** The pull request that adds `render.yaml` must be merged.
2. **Create a Render account** at render.com. Signing up with GitHub is easiest. When Render asks which repositories it may see, choose `zoerosep/Reclaim`.
3. In the Render Dashboard, click **New > Blueprint**.
4. Click **Connect** next to the Reclaim repository.
5. Give the Blueprint a name (for example `reclaim-test`) and choose the branch **main**. Leave **Blueprint Path** as `render.yaml`.
6. Render shows the service it will create (`reclaim`, free plan) and asks for two values:
   - `RECLAIM_ACCESS_PASSWORD`: the test password you chose.
   - `UNSPLASH_ACCESS_KEY`: the new Unsplash key. If you don't want the Unsplash search, type `none`; the app then shows Unsplash as unavailable.

   Render only asks for these once, when it first creates the service. You can change them later in the service's **Environment** tab.
7. Click **Deploy Blueprint**. The first build takes several minutes. Watch it under the service's **Logs**; it is done when the service shows **Live**.
8. Open the address shown at the top of the service page. A **Reclaim test site** page asks for the test password. After the right one, that browser stays signed in for 30 days. The page is part of the site, so it works in every browser, including Brave on phones and the browsers inside apps like Messenger and Facebook.
9. Try the demo path: click the Garden sample, save a match to the vault, open the reporting guide.

## Good to know

- **It sleeps.** On the free plan, Render stops the service after 15 minutes with no visitors. The next visit takes about a minute while it starts again. Before a demo or a test session, open the site a few minutes early.
- **Updates are automatic.** Each time something is merged into `main` and the GitHub checks pass, Render rebuilds and redeploys. Nothing to do by hand.
- **Nothing is kept on the server.** The sample catalog is rebuilt every time the service starts. Saved evidence lives only in each tester's own browser, so testers don't see each other's records, and a tester's records stay on their device.
- **Unsplash limit.** The demo key allows 50 Unsplash requests an hour, shared by everyone using the test site. Search results are cached for an hour, which helps.
- **Search engines.** With the password on, nothing can be indexed. Without it, the site is open to anyone who has or finds the link.

## Changing things later

- **Make the site open to anyone with the link:** service page > **Environment** > delete `RECLAIM_ACCESS_PASSWORD` > save. Render redeploys.
- **Change the password or the Unsplash key:** same place; edit the value and save.
- **Take the site down:** service page > **Settings** > **Delete Web Service**.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| The build fails | Open **Logs**, copy the red lines, and send them to the team. The `docker` GitHub check usually shows the same error first. |
| The page keeps loading for a minute | The service was asleep. Wait; it wakes up by itself. |
| The password page keeps coming back | Check the password in **Environment**; it must match exactly. Changing it signs everyone out, so testers need the new one. A browser that blocks all cookies will ask every time. |
| Unsplash shows as unavailable | The key is missing, wrong, or set to `none`. Fix `UNSPLASH_ACCESS_KEY` in **Environment**. |

## Running the same thing on your own computer (optional)

If Docker Desktop is installed:

```
docker build -t reclaim .
docker run --rm -p 10000:10000 -e RECLAIM_ACCESS_PASSWORD=test reclaim
```

Then open http://localhost:10000. For everyday work, keep using the two-terminal setup in the README.

## Sources

- [Render: Deploy for free](https://render.com/docs/free)
- [Render: Blueprints (infrastructure as code)](https://render.com/docs/infrastructure-as-code)
- [Render: Blueprint YAML reference](https://render.com/docs/blueprint-spec)
