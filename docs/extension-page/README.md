# Extension page and example images

The source of the extension's page on mediawiki.org, `Extension:InPagePlots`, and of the images it shows. Keep them up to date when a feature changes what editors write or what readers see.

| File | What it is |
|---|---|
| `Extension_InPagePlots.wikitext` | The `Extension:InPagePlots` page, ready to paste |
| `InPagePlots_image_examples.wikitext` | A wiki page with one chart per image, in the order of `NAMES` in `make-images.mjs` |
| `images/InPagePlots * chart example.png` | The images, named as they are on Commons and in the page |
| `image-description.wikitext` | Description page text used when uploading the images |
| `make-images.mjs` | Screenshots the charts on the examples page into `images/` |

## Updating the images

1. Edit `InPagePlots_image_examples.wikitext`. Keep each chart's code the same as its example in `Extension_InPagePlots.wikitext`, so every image shows exactly what the code next to it draws.
2. Save it to a wiki with the changed extension installed, as the page `InPagePlots image examples`, for example on the development VM:

   ```sh
   cd /opt/htdocs/mediawiki
   sudo -u apache WIKI=test123 php maintenance/run.php edit --summary "Update examples" "InPagePlots image examples" \
     < extensions/InPagePlots/docs/extension-page/InPagePlots_image_examples.wikitext
   ```
3. Make the images, from the extension's folder. This needs Node.js and Playwright with Chromium, as for the browser walkthrough (`tests/e2e/README.md`):

   ```sh
   IPP_WIKI_URL=https://138.68.8.175/test123 IPP_INSECURE_TLS=1 node docs/extension-page/make-images.mjs docs/extension-page/images
   ```
   `IPP_INSECURE_TLS=1` is only for a wiki with a self-signed certificate. The window is 1280 pixels wide, so charts are drawn in the wide layout; images are saved at twice the size for sharp text.
4. Look at every image before using it. The checks in the walkthrough do not judge how a chart looks.
5. For a new chart, add its name to `NAMES` in `make-images.mjs`, in page order. The file becomes `InPagePlots <name> chart example.png`.

## Publishing

- Upload changed images to Commons under the same names, as new versions, so the page picks them up. To try them first on a local wiki:

  ```sh
  sudo -u apache WIKI=test123 php maintenance/run.php importImages \
    --comment-file=extensions/InPagePlots/docs/extension-page/image-description.wikitext \
    --summary="InPagePlots example chart" --extensions=png --overwrite \
    extensions/InPagePlots/docs/extension-page/images
  ```
- Paste `Extension_InPagePlots.wikitext` into the page on mediawiki.org, and save the same text to a local wiki to check it. The infobox and install boxes use mediawiki.org templates and show as red links elsewhere.
