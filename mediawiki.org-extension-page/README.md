# Page and pictures for mediawiki.org

The source of `Extension:InPagePlots` on mediawiki.org. Keep it up to date when a feature changes what editors write or what readers see.

| File | What it is |
|---|---|
| `mediawiki.org-extensions-InPagePlots.txt` | The page, ready to paste |
| `images/` | The pictures, named as in the page and on Commons |
| `image-description.txt` | Text for the description pages of the pictures |
| `example-wiki/` | The wiki page behind the pictures, with one chart for each, in the order of `NAMES` in `make-images.mjs` |
| `make-images.mjs` | Takes the pictures |

## Taking the pictures again

1. Edit `example-wiki/InPagePlots_image_examples.wikitext`. Keep each chart's code the same as its example in the page, so every picture shows exactly what the code next to it draws.
2. Save it to a test wiki that has the changed extension, as the page `InPagePlots image examples`. From MediaWiki's folder:

   ```sh
   php maintenance/run.php edit --summary "Update examples" "InPagePlots image examples" \
     < extensions/InPagePlots/mediawiki.org-extension-page/example-wiki/InPagePlots_image_examples.wikitext
   ```
3. Take the pictures, from the extension's folder. This needs Node.js and Playwright with Chromium, as for the browser walkthrough (`tests/e2e/README.md`):

   ```sh
   IPP_WIKI_URL=https://wiki.example/w node mediawiki.org-extension-page/make-images.mjs mediawiki.org-extension-page/images
   ```

   Add `IPP_INSECURE_TLS=1` for a wiki with a self-signed certificate. Visitors must be able to read the page. The window is 1280 pixels wide, so charts are drawn in the wide layout; pictures are saved at twice the size for sharp text.
4. Look at every picture before using it. The checks in the walkthrough do not judge how a chart looks.
5. For a new chart, add its name to `NAMES` in `make-images.mjs`, in page order. The file becomes `InPagePlots <name> chart example.png`.

## Publishing

- Upload changed pictures to Commons under the same names, as new versions, so the page picks them up.
- Paste `mediawiki.org-extensions-InPagePlots.txt` into the page on mediawiki.org.
- To try both on a test wiki first, save the page there and import the pictures. The infobox and install boxes use mediawiki.org templates and show as red links elsewhere.

  ```sh
  php maintenance/run.php importImages \
    --comment-file=extensions/InPagePlots/mediawiki.org-extension-page/image-description.txt \
    --summary="InPagePlots example chart" --extensions=png --overwrite \
    extensions/InPagePlots/mediawiki.org-extension-page/images
  ```
