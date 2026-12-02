# Ferramentas do zlib mcp v0.0.16

Origem: `tools/list` de `~/.local/bin/zlib mcp`, heartleo/zlib v0.0.16 (MIT), 2026-12-02.

## Ferramentas

- check_domains | Probe known Z-Library domains to find healthy, reachable mirrors without logging in or changing settings. Uses ZLIB_PROXY when set. | args: 
- delete_download_history | Remove a book entry from the user's remote Z-Library download history by ID or id:hash. Local files are kept. | args: id*
- download_book | Download a Z-Library book by its id:hash reference to a local directory, and optionally send it to Kindle via SMTP or import it into WeRead. Overwrites an exist | args: id*,dir,send_to_kindle,send_to_weread,no_embed
- edit_metadata | Write metadata into a local ebook, rewriting the file in place, and optionally rename it. Set title, authors, series, publisher, published, languages, tags, rat | args: file_path*,title,title_sort,authors,author_sort,series,series_index,publisher,published,languages,tags,rating,description,isbn,identifiers,cover_url,clear,rename,rename_to,dry_run
- get_book | Fetch full metadata and description for a single Z-Library book by its id:hash reference. | args: id*
- get_download_history | List the signed-in user's Z-Library download history with pagination and optional format filter. | args: page,format
- get_most_popular_books | List the most popular books on Z-Library. | args: 
- get_profile | Get the signed-in Z-Library account profile and daily download quota. | args: 
- get_recommended_books | List personalized book recommendations for the signed-in Z-Library account. | args: 
- get_saved_books | List favorite (saved) books in the signed-in Z-Library account with pagination. | args: page
- import_to_weread | Upload a local ebook (EPUB, PDF, MOBI, AZW3 or TXT, up to 20 MiB for TXT, 300 MiB for other formats) to the user's WeRead shelf. Requires a WeRead login made wi | args: file_path*
- lookup_metadata | Look a book up in online catalogues (Open Library, Google Books, Goodreads, Douban, WeRead) by a local file or by title, authors and ISBN, and return ranked mat | args: file_path,title,authors,isbn,sources
- read_metadata | Read the metadata of a local EPUB, FB2, DOCX, MOBI, AZW3 or PDF file, offline: title, authors, series, publisher, date, languages, tags, identifiers, descriptio | args: file_path*
- search_books | Search Z-Library books by keyword with optional filters for file format, language, year range, exact match, and sort order. Returns books with id in id:hash for | args: query*,page,count,extensions,languages,from_year,to_year,exact,order
- send_to_kindle | Email a local ebook file to the user's configured Kindle address via SMTP. Does not require a Z-Library login. | args: file_path*

## Modo read-only

README: `zlib mcp --read-only` esconde download, exclusão de histórico, Kindle, WeRead e edição de metadados.
