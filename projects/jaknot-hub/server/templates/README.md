# TikTok Shop templates

Put the `Bothplatforms_<Category>_<date>_template.xlsx` files from TikTok Shop Seller Center here
(Seller Center -> add products -> batch upload -> download the template of each category).

The export button on the Supplier Catalog page fills these files, so:

- Never rename or edit them. The categories, dropdown values and required fields are read from the file itself.
- One file only accepts the categories listed inside it. Products from different categories can end up in different files; the app then downloads a .zip with one .xlsx per template.
- TikTok updates templates from time to time. Download the new ones and replace the old files; the server reloads them automatically.
- Folder can be changed with `TIKTOK_TEMPLATES_DIR` in `server/.env`.
