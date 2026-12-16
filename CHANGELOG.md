## [6.3.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.2.1...v6.3.0) (2026-12-16)

### Features

* **images:** show the images an article carries inline ([#446](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/446)) ([73a4689](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/73a4689257788114fcb13290582da89c8155bf19))

## [6.2.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.2.0...v6.2.1) (2026-12-14)

### Bug Fixes

* **app-ui:** show queryNote, tell an unreadable edition from a missing one, and stop dumping data: images ([#441](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/441)) ([7932520](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7932520e0143deb8da1d1eab5e7f9f195e07b9a1)), references [#390](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/390)
* **get-article:** open a topic's edition in the language asked for, and tighten locale and search-url fallbacks ([#440](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/440)) ([d1c4327](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d1c43272be4c7d5b5421dbba7264bf2056b5f0c2))
* make token-budget advice and sizes true (sections, compact preview, maxTokens limit, glossary full replies) ([#439](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/439)) ([fe7557f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/fe7557f4b7b8a90b6181f6790bf562d3c127bfba)), references [#382](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/382)
* **markdown:** name inline data: images, escape support.jamf.com text and echoed titles, and stop linking to # ([#443](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/443)) ([bfd437b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/bfd437b960a98f594b6cbe70a1e4c02c84e169dc)), references [#389](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/389)
* **search:** check suggestions under the search's filters, match topics and katakana as words, keep short sentences, drop 1-2 letter fuzzy junk ([#442](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/442)) ([b8c4f44](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b8c4f442f291534559fd4025439c12e15239b8e2)), references [#391](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/391) [#391](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/391) [#391](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/391) [#391](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/391)

### Dependencies

* release with semantic-release 26 on Node 26 ([#438](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/438)) ([66e53ba](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/66e53ba74553ece036b0678c1502bed58e3bb867)), references [#423](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/423) [#423](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/423) [#51](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/51) [#436](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/436) [#437](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/437) [#423](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/423)

## [6.2.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.1.1...v6.2.0) (2026-12-07)

### Features

* **registry:** publish this server to the official MCP Registry ([#428](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/428)) ([30d83c1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/30d83c1bdc6e1db859a2d83a35f885d45afa8d86)), closes [modelcontextprotocol/registry#1468](https://github.com/modelcontextprotocol/registry/issues/1468)

### Bug Fixes

* **release:** pin cosign-installer to a tag that exists ([#435](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/435)) ([ad97fe9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ad97fe9b134f1c52112e9be94c7e46a8241d0939))
* **topic-resolver:** open a legacy bundle url that names no locale ([#432](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/432)) ([52e1528](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/52e152890060629d7356ad3f6abc1acabd53e888))

### Dependencies

* bump @vitest/coverage-v8 ([#418](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/418)) ([421fe0b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/421fe0b34de094e7dceb66c223e905c51d5b14a4))
* bump the dev-dependencies group across 1 directory with 5 updates ([#425](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/425)) ([7c3b053](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7c3b05351b485b3d136a77fc94a7c3ed257c3993))
* bump the dev-dependencies group with 2 updates ([#420](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/420)) ([2bc7689](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/2bc768986586bb84b0306b48af53d6688f73afcd))
* bump turndown from 7.2.4 to 7.2.5 ([#419](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/419)) ([653ca9f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/653ca9f913c0288483bdc4a9c16bb5e406feb9d4))
* bump vitest from 5.0.5 to 5.1.0 in the vitest group ([#417](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/417)) ([1c8f213](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1c8f2139fb90ae0272aedcd106debaa9157b8efa))
* bump vitest from 5.1.0 to 5.1.1 in the vitest group ([#421](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/421)) ([7f4eb9f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7f4eb9f6ff76bfd1b086da5844ca3853bfe04e73))
* close dev-scope security alerts via npm bump and overrides ([#427](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/427)) ([29239d6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/29239d64b415b5b38a0a5a94a389c731c2a6733d)), closes [#423](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/423)

### Refactoring

* **tools:** trim the tools/list payload by 45% without losing agent success ([#433](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/433)) ([c8e2553](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c8e255359700930a3ca7f150d11d797a0f196e15)), closes [#199](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/199)

### Build

* **eval:** measure tool selection and retrieval against the live tool surface ([#429](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/429)) ([3a53373](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/3a533739a1e8df7995b7223fd6319f03fa7670d1))

## [6.1.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.1.0...v6.1.1) (2026-11-10)

### Bug Fixes

* **concepts:** serve concepts.jamf.com as the English-only site it now is ([#416](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/416)) ([016c9b3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/016c9b329e8173913dc0ed3b7b697eaa453207da)), closes [#414](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/414) [#413](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/413) [#408](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/408) [#402](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/402) [#408](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/408) [#413](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/413)

### Dependencies

* bump handlebars ([#406](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/406)) ([e8e1828](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e8e1828cacdcf4698c6012b2d0099677a9f7d66c))
* bump the dev-dependencies group with 3 updates ([#407](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/407)) ([c8f0cfb](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c8f0cfb7abd38840f25c9bc58191bb2f526c9f6d))
* bump the dev-dependencies group with 4 updates ([#410](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/410)) ([3a86396](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/3a863960c9c98c52efda741dbd7565d727f3cbe9))
* bump the security group across 1 directory with 1 update ([#412](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/412)) ([63fc0fa](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/63fc0fa74769fdd20dd4dcc3d6aa757510edde2e))
* bump vitest from 5.0.3 to 5.0.5 in the vitest group ([#409](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/409)) ([d817396](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d817396301c8e5b2f4d87326a3dbcc36920aa5cb))

## [6.1.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.14...v6.1.0) (2026-10-12)

### Features

* adopt MCP SDK 2.3 — tool input cap and scheme-wildcard CORS origins ([#405](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/405)) ([9e0b979](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9e0b979e6dc0d57d8c7c582fb90c193e60383401))

### Dependencies

* bump brace-expansion in the security group across 1 directory ([#397](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/397)) ([c82b5f0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c82b5f001d13b9123f3fdd870fe17b4b4bb6d7f3))
* bump source-map-js ([#400](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/400)) ([be1f339](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/be1f339cd5257b8ab86ad9f1260d6f92331b221d))
* bump the dev-dependencies group with 3 updates ([#396](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/396)) ([9ef1ccb](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9ef1ccba3204a386c3ece0f86c676fac655c3c24))
* bump vitest from 5.0.1 to 5.0.2 in the vitest group ([#395](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/395)) ([486d7ff](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/486d7ff8a421f0471a0e62a2beb2a6357557f33c))
* bump vitest from 5.0.2 to 5.0.3 in the vitest group ([#398](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/398)) ([6eea45d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6eea45dd8e3d84bf7878a645bce26b24d6815dae))

## [6.0.14](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.13...v6.0.14) (2026-09-29)

### Bug Fixes

* **app-ui:** ask for the next page and a suggestion in the language on screen, open a TOC row by its own ids, and forward every locale the tools take ([#377](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/377)) ([e69e5ad](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e69e5adaaf433f3f20e2f6733ed683ec42278387)), closes [#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363)
* **app-ui:** show escaped characters without their backslash, and read the host locale by its language and script ([#387](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/387)) ([6770334](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/677033473d7b18e644fe1130f0c2c7536e645541)), closes [371-#380](https://github.com/GET-Technology-Inc/371-/issues/380) [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378) [#386](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/386) [#377](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/377) [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371) [#380](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/380) [#379](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/379) [#386](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/386) [#267](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/267)
* **cache:** make CACHE_TTL_TOC and CACHE_TTL_PRODUCTS govern the caches the README says they do ([#369](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/369)) ([d02f45e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d02f45e9411fae1be32b71046a77b395046190f0)), closes [#296](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/296) [#335](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/335) [#366](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/366) [#366](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/366)
* **config:** read a blank CACHE_DIR or USER_AGENT as unset, refuse a USER_AGENT fetch cannot send, allow macOS's temp dir without TMPDIR, and read CLI options strictly ([#381](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/381)) ([a3a9713](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a3a97132dbc09c067197815af54d214e954e9455)), closes [#375](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/375) [#375](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/375)
* **config:** space retries by RATE_LIMIT_DELAY too, read number settings strictly, and check that every documented variable takes effect ([#375](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/375)) ([f5fff65](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f5fff65511849556ab72eb6d5a06902897b1ebd1)), closes [#369](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/369) [#369](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/369)
* **get-article:** find each topic by the address Jamf publishes it at, so every url jamf_docs_get_toc lists opens ([#383](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/383)) ([df50bb2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/df50bb2fe88db890f0924b7d9df0a89f9fa5317d))
* **get-article:** say in the note and in contentLocale which language a learn.jamf.com article is served in, batch too ([#386](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/386)) ([0e7a098](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0e7a098f1ff71a560b975514f32c0550edf038bb)), closes [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378) [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378)
* **get-article:** serve a concepts.jamf.com or support.jamf.com page in the language asked for, and read a support.jamf.com collection as its list of articles ([#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378)) ([86f3583](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/86f358327a46a7dd322d747011252e02396cb94a)), closes [#365](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/365) [#fragment](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/fragment) [#fragment](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/fragment)
* **get-toc:** serve concepts.jamf.com and support.jamf.com TOCs in an unpublished language as en-US, not an error ([#365](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/365)) ([a9cf81b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a9cf81b6c3bf0e4cb3617a11d89edb395df53e31)), closes [#352](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/352) [#357](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/357)
* **get-toc:** stop saying a concepts.jamf.com or support.jamf.com TOC's entries have a contentId ([#364](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/364)) ([dbec080](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/dbec0809b22d9737b35c9ba64f7b3eedeb62202a)), closes [#358](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/358) [pre-#351](https://github.com/GET-Technology-Inc/pre-/issues/351) [#359](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/359) [#348](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/348) [#354](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/354)
* **glossary:** name the entries a partial answer left out, and advise no larger maxTokens when none would get more ([#382](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/382)) ([7732e71](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7732e71876adbe2bc73156b3c6f2c9b71e794680)), closes [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371) [#346](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/346) [#372](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/372) [#372](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/372)
* **glossary:** stop advising a larger maxTokens at 50000, and rank a term defined in full-width parentheses first ([#372](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/372)) ([50ef055](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/50ef055ffaf4f4f781d0b279b913a03b16239f80)), closes [#364](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/364) [#346](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/346) [#368](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/368)
* **list-products:** ask for a maps list that cannot be read once per call, not twice ([#392](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/392)) ([eb18c05](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/eb18c05b11ae0a445fd272d07d4391b96c0eeb53)), closes [#345](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/345) [#345](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/345) [#335](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/335) [#345](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/345)
* **providers:** quote a provider's failure on one line in every catch-all, and name a MapsProvider that fails mid-call in list_products' note ([#366](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/366)) ([552d0a9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/552d0a929aa9733dfe4fa9e5840ae8324197e2cc)), closes [#362](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/362)
* **registry:** read the training content types from the maps list, and fix DOC_TYPE_CONTENT_TYPE_MAP ([#393](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/393)) ([cd884ef](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/cd884ef937b3962fbaeb06b92a3cd1fecf08963e)), closes [#379](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/379) [#385](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/385)
* **search:** advise only what can change a search, keep short Chinese and Japanese excerpts, find two-letter titles, and leave out provider rows that link nowhere ([#391](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/391)) ([b050d9f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b050d9f129fa6d56b3c15b42bbe61d09ca81cfab)), closes [#376](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/376) [#379](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/379) [371-#380](https://github.com/GET-Technology-Inc/371-/issues/380) [#390](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/390) [#390](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/390)
* **search:** give a result's snippet as text, decoding its apostrophe, quotation mark and greater-than references once ([#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371)) ([0803a96](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0803a964b75f28ccf84872bfcae16ee980ff4fa8)), closes [#x27](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/x27) [#x27](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/x27) [#x27](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/x27) [#325](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/325)
* **search:** read full-width letters and digits as ASCII, and search a phrase in 「」, 『』 or « » as a phrase, or loosely when no page has it ([#390](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/390)) ([f3d0895](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f3d0895d4a715bc404a16ff784a753d547d0ed78)), closes [#376](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/376) [#376](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/376) [#376](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/376)
* **search:** return every topic that shares a Fluid Topics cluster, and show only a version number as a version ([#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363)) ([547e46e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/547e46e7f48a642c72ef34b69e8558e463f2f9d5)), closes [#349](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/349) [#349](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/349) [#349](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/349)
* **search:** return the Jamf Training Catalog courses Jamf's search ranks among the results, marked external, instead of dropping them ([#379](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/379)) ([ff36ab1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ff36ab1e366d114be67812e51a9ced4514acf2bb)), closes [#294](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/294) [#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363) [#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363) [#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363) [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371) [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371) [371-#378](https://github.com/GET-Technology-Inc/371-/issues/378) [372-#375](https://github.com/GET-Technology-Inc/372-/issues/375) [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378) [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371)
* **search:** suggest accented, full-width and Thai words whole, search a phrase in curly or full-width quotes as one, and stop suggesting fewer words that find nothing ([#376](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/376)) ([691c79b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/691c79b31760c8f9fc36af29075eb55a67a32551)), closes [#368](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/368)
* **sources:** follow concepts.jamf.com redirect pages, list support.jamf.com related articles, and read nested collections ([#388](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/388)) ([a5cd7f9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a5cd7f9c7717b20aa7903ccff9f81667db9b6d82)), closes [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378) [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378) [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378) [#fragment](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/fragment)
* **sources:** spell APNs, IdP, iPad and the other terms in a title made from a slug as the page does ([#367](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/367)) ([7eb8438](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7eb8438b9d3ee8d932b0488669769a028f9564c9)), closes [#347](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/347) [#356](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/356) [#342](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/342) [#347](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/347)
* **sources:** title support.jamf.com and concepts.jamf.com pages as the sites list them, in each locale's language, not from their URL slugs ([#380](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/380)) ([483fd21](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/483fd21e82ef34e3d3a1992f6f2acdf7930339e1)), closes [#378](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/378)
* **tools:** bound the string inputs that had no bound, advise on a url that resolves to no topic, and never advise maxTokens over 50000 ([#384](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/384)) ([e387c19](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e387c198895c3ae0660eac6133326fa205c548d5)), closes [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371) [#372](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/372)
* **tools:** keep the `<placeholder>`s and entity names a page shows as text in markdown, and escape table cells once ([#389](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/389)) ([fe8438e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/fe8438ec8ca1235b2dd3f9152aabc3e28e5a49b3)), closes [#60](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/60) [#371](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/371)
* **tools:** read Chinese and Japanese words in search and the glossary, and accept a one-character CJK query ([#368](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/368)) ([edd19c9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/edd19c9b49854523bb33fe0f0887dad30591ea02)), closes [#356](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/356)
* **tools:** show only a version number as an article's version, give the 404 advice only for the article's own 404, word an unreadable maps list plainly, and bound urls ([#374](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/374)) ([126e3c5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/126e3c5b7a1cb73e8ae8f901e0e7cb7506787071)), closes [#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363) [#349](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/349) [#363](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/363)

### Performance

* **sources:** request a static-source page or map TOC once for calls made at once, and a sitemap once for every language's index ([#370](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/370)) ([b7a7ebb](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b7a7ebbf0dfe6ee7052122f20a438439153d55fa)), closes [#341](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/341) [#339](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/339) [#361](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/361) [#360](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/360) [#352](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/352)
* **tools:** request the glossary's TOC and definitions once for lookups made at once, and a map's topics once when the cache answers late ([#373](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/373)) ([1e2a627](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1e2a627b817c9e30e52ed0e5be5f36b6c8553afe)), closes [#370](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/370) [#341](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/341)
* **tools:** search other sites alongside learn.jamf.com, and share one request for a topic, a search or a map's TOC ([#385](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/385)) ([a00629f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a00629f2f0e1283155c31b7639ead35d11b8dc5d)), closes [#380](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/380) [#370](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/370) [#373](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/373) [#354](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/354)

### Dependencies

* bump the security group across 1 directory with 1 update ([#394](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/394)) ([2f12ddb](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/2f12ddbb094e9a6b88dcc8028b16c010606abd97))

## [6.0.13](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.12...v6.0.13) (2026-09-28)

### Bug Fixes

* **cache:** never fail a reply because the cache threw, or answered a miss with undefined ([#361](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/361)) ([dad3068](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/dad30684f17593d5beefa3166904b41afbbfc4ba)), closes [#354](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/354) [#private](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/private)
* **get-toc:** serve each language its own support.jamf.com collection, by the id list_products gives it ([#352](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/352)) ([d58e995](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d58e99514ed61064eaf5ec7ce9d79495095e102e))
* **get-toc:** stop saying a concepts.jamf.com TOC is not published in the language it was served in ([#357](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/357)) ([0a91614](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0a916149857b51e4471d426d54de2194c164df27))
* **list-products:** list the locales each support.jamf.com collection is in, and stop caching a page without its data ([#360](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/360)) ([99d7623](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/99d762303bfed3d1daad78e9d0451d069312622b)), closes [#352](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/352) [#345](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/345)
* **providers:** name a MapsProvider that fails, not learn.jamf.com, in the glossary's error and list_products' note ([#362](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/362)) ([cfb878c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/cfb878c25a964938e17dba23ea9b6fe3b46965a8)), closes [#355](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/355) [#360](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/360) [#360](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/360)
* **providers:** read a null or mistyped field in a provider's answer as absent, instead of failing the reply ([#355](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/355)) ([b6af604](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b6af6047973756fd92da8757312d4c9489b9b1e2)), closes [#348](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/348) [#348](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/348) [#354](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/354) [#354](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/354)
* **resources:** name the map a product's table of contents was read from, so an entry can be fetched by mapId + contentId ([#358](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/358)) ([a21632c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a21632ce536c395a2ca418cdf4de90e09a04cac9))
* **resources:** return a product's whole table of contents, not its first page, and mark a body that is not whole ([#353](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/353)) ([105831b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/105831ba74b657bf95217c0d475f99c766d80e1b))
* **search:** cut each page to maxTokens as it is walked, so every result is on some page ([#359](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/359)) ([cd33d94](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/cd33d94e1586706a12c6f469de624c324b526421))
* **search:** match a two-character Chinese or Japanese query against the other-source titles ([#356](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/356)) ([c7dd3d2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c7dd3d25778943baf5286c42798cbe1abc52afd3))
* **search:** report a failed search as an error, and keep JSON and other-source matches in a reply with no results ([#354](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/354)) ([cc49837](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/cc498379a278c146726fda8cfb0a65df9008891a))

## [6.0.12](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.11...v6.0.12) (2026-09-27)

### Bug Fixes

* **get-article:** let the pair decide and keep the resolution notes when an ArticleProvider answers ([#340](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/340)) ([7a07769](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7a07769061517bd3b074a67a5904819ffcb52bfa)), closes [#322](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/322)
* **get-toc:** cut each page to maxTokens as it is walked, so every top-level entry is on some page ([#351](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/351)) ([c6ab3f5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c6ab3f5983cbb97ccb8033efe91c8c746227aa2e))
* **glossary:** say a match did not fit maxTokens, not "No glossary entries found" ([#346](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/346)) ([a39d0d5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a39d0d589acb51507907493e1391f77b6499bc33))
* **list-products:** say which sources could not be read, and keep a registry fallback for a minute, not a day ([#345](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/345)) ([8cb2073](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8cb2073d61cc6d05b65ab954c68d7e8810404817)), closes [#264](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/264) [#188](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/188) [#264](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/264)
* **search:** filter jamf-routines by its own publication instead of reporting the filter as not applied ([#350](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/350)) ([b63bac5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b63bac50c5f3afc6e1adb307c327b1dfa9d30cf9)), closes [#343](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/343)
* **search:** keep one version of each topic a SearchProvider returns, as the Fluid Topics path does ([#349](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/349)) ([0488a80](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0488a8024fe7aa1fff3feefd4cf259b096d4a2eb)), closes [#76](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/76) [#78](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/78) [#344](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/344) [#fragment](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/fragment)
* **search:** match a product on any of its classification values, as the upstream filter does ([#343](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/343)) ([e2c01b6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e2c01b69f39e1e05251dee5fd855baca71d5ac1e))
* **search:** put each result's publication in structuredContent, and the other-source matches in the JSON text ([#348](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/348)) ([8f6881b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8f6881b5844f0d9720b3c49dc3673fa03e36d255)), closes [#78](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/78) [#200](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/200) [#343](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/343) [#343](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/343)
* **search:** stop saying Fluid Topics ranked results that a SearchProvider ranked ([#344](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/344)) ([c5fe7be](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c5fe7be6e5983faf6bd1698d2aa2289d8e1d1260)), closes [#337](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/337)
* **sources:** give each static page one URL, the one its site serves without a redirect ([#342](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/342)) ([a904d41](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a904d4195147f219f411e21062a742d936fa146b)), closes [#338](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/338)
* **sources:** title a non-ASCII slug with its own words, not its percent-escapes ([#347](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/347)) ([ade0124](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ade012440712e85c99fa74b10fa82b426a8f2b89)), closes [#342](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/342) [#342](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/342) [#342](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/342)

### Performance

* **get-article:** load a map's TOC index once per article, and share one load across concurrent articles ([#341](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/341)) ([61aae18](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/61aae182c595c6a9019d35768729ce3f7ba937bb)), closes [#339](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/339)

### Dependencies

* bump typescript-eslint in the dev-dependencies group ([#331](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/331)) ([c08ddd9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c08ddd921b87581de2d91e2b81d9edd60d873877))

## [6.0.11](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.10...v6.0.11) (2026-09-24)

### Bug Fixes

* **sources:** decode static page title entities once, and clear the open CodeQL alerts ([#325](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/325)) ([3add6a2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/3add6a2652fade13683b5faa017dbba1e4fff8f7)), closes [#13](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/13) [#263](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/263) [#14](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/14) [#15](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/15)

## [6.0.10](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.9...v6.0.10) (2026-09-24)

### Bug Fixes

* **glossary:** report a failed fetch as an error, not as "No glossary entries found" ([#324](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/324)) ([f13a47b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f13a47b9b448941b7011bfba5d59ba3d2e7b7c4e))

## [6.0.9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.8...v6.0.9) (2026-09-24)

### Bug Fixes

* **get-article:** keep every reply within maxTokens, and count notes in tokenCount ([#323](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/323)) ([d27b48d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d27b48d82491a3d907b4053aa11d563a22a0144d))

## [6.0.8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.7...v6.0.8) (2026-09-24)

### Bug Fixes

* **get-article:** label an article with its own address, and offer sub-topics for a missed section ([#322](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/322)) ([9a829db](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9a829dbdb6b5c69a036e2d51ef2b70b59135bdf3))

## [6.0.7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.6...v6.0.7) (2026-09-24)

### Bug Fixes

* **glossary:** say product does not filter, and stop answering DEP, APNs and group with unrelated entries ([#321](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/321)) ([9df7a34](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9df7a34108106be3fd8699de25b03e6686255258)), closes [#209](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/209)

## [6.0.6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.5...v6.0.6) (2026-09-24)

### Bug Fixes

* **sources:** take concepts.jamf.com titles from the article, not the first <h1> on the page ([#318](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/318)) ([77b8af5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/77b8af55bcb3fda93532a1a459644736117a820e))

## [6.0.5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.4...v6.0.5) (2026-09-24)

### Bug Fixes

* **cache:** stop the startup sweep deleting files the cache did not write, and check CACHE_DIR by location ([#320](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/320)) ([ddff96b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ddff96babcd8d49e07235838b63244c6f1e7f75c)), closes [#253](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/253) [#253](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/253) [#313](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/313) [#313](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/313)

## [6.0.4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.3...v6.0.4) (2026-09-24)

### Dependencies

* drop the redundant @types/js-yaml, and clear three CI deprecation warnings ([#315](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/315)) ([053bbcd](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/053bbcdeed08a70b31d78d8020bfd09dede01ac4)), closes [#310](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/310)

## [6.0.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.2...v6.0.3) (2026-09-24)

### Bug Fixes

* **tools:** make tool and prompt descriptions match their schemas ([#317](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/317)) ([c0b60ae](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c0b60ae780aa75e1b71101c70ef28fe8b3aa089c)), closes [#78](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/78)

## [6.0.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.1...v6.0.2) (2026-09-24)

### Bug Fixes

* **http:** key empty X-Forwarded-For on the peer and remove signal listeners on close ([#316](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/316)) ([6341b4e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6341b4e8949f6718bd5c549ba1aea05acf66a0f3))

## [6.0.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v6.0.0...v6.0.1) (2026-09-24)

### Bug Fixes

* **config:** keep a relative CACHE_DIR inside the project by path segment, and unit-test config.ts ([#313](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/313)) ([797cf05](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/797cf057dd497f17de386506052be017adc62e00)), closes [#296](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/296) [#78](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/78)

## [6.0.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.7...v6.0.0) (2026-09-24)

### ⚠ BREAKING CHANGES

* Node.js 24 or later is required; Node.js 20 and 22 are
no longer supported or tested. Upgrade to Node.js 24 or later. The 5.x
releases stay on npm for older runtimes: on Node 20 or 22, an unpinned
`npx -y @get-technology-inc/jamf-docs-mcp-server` keeps resolving to the
newest 5.x, because npm prefers the newest release whose `engines` field
accepts the running Node, and `@get-technology-inc/jamf-docs-mcp-server@5`
pins it explicitly.

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>

### Build

* require Node.js 24 or later ([#311](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/311)) ([9dadbb3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9dadbb3f5fda6893da1cd50fcebf291e70523813))

## [5.11.7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.6...v5.11.7) (2026-09-24)

### Dependencies

* bump js-yaml from 4.3.2 to 5.4.2 ([#310](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/310)) ([064d149](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/064d14942ba60a6f93f77d5fa18ad54ba8df2ec8))

## [5.11.6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.5...v5.11.6) (2026-09-24)

### Dependencies

* move the app-ui bundle to ext-apps 2.0, MCP SDK 2.1 and zod 4.6.5 ([#306](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/306)) ([7f8b100](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7f8b1001282f5bfbcd14324723fa56516c6d9f8d)), closes [#301](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/301) [typescript-sdk#2590](https://github.com/GET-Technology-Inc/typescript-sdk/issues/2590) [#2494](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/2494) [#2698](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/2698) [#2654](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/2654)

## [5.11.5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.4...v5.11.5) (2026-09-24)

### Dependencies

* bump tsx from 4.23.13 to 4.23.15 ([#309](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/309)) ([b8866b5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b8866b5157a4155de0bfba05168d4dcb20d573bd))

## [5.11.4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.3...v5.11.4) (2026-09-24)

### Dependencies

* bump vitest and @vitest/coverage-v8 to 5.0.1 ([#304](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/304)) ([f9b30bb](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f9b30bba5dc24f4a67597b92d62d2d4cbea18228)), closes [#300](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/300) [#298](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/298) [#300](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/300)

## [5.11.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.2...v5.11.3) (2026-09-24)

### Bug Fixes

* **deps:** unblock js-yaml updates, and group the Dependabot bumps that must move together ([#305](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/305)) ([986fbde](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/986fbdee8cddb15cd50818261d46666eb7b987ae)), closes [#203](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/203) [#298](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/298) [#302](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/302) [#203](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/203) [#236](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/236) [272/#274](https://github.com/272/jamf-docs-mcp-server/issues/274) [#291](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/291) [300/#301](https://github.com/300/jamf-docs-mcp-server/issues/301) [272/#274](https://github.com/272/jamf-docs-mcp-server/issues/274) [298/#300](https://github.com/298/jamf-docs-mcp-server/issues/300) [#236](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/236) [#301](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/301) [#291](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/291)

## [5.11.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.1...v5.11.2) (2026-09-23)

### Dependencies

* bump @types/node from 26.5.1 to 26.6.2 ([#302](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/302)) ([abd57ff](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/abd57ff4604963c115013d4d2f1520c67b3225b1))

## [5.11.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.11.0...v5.11.1) (2026-09-23)

### Dependencies

* bump eslint from 10.10.0 to 10.11.0 ([#299](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/299)) ([97c9bed](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/97c9bed05ee71ff78e0c9a332c68b6214932f318))

## [5.11.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.9...v5.11.0) (2026-09-21)

### Features

* **config:** make the five request settings real ([34b16f6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/34b16f622df2bb34736f6016d460324c8239650d)), closes [#296](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/296) [#296](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/296)

## [5.10.9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.8...v5.10.9) (2026-09-18)

### Bug Fixes

* **sources:** make concepts.jamf.com breadcrumbs reachable ([#295](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/295)) ([01dbad9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/01dbad96b33b31c76efce9d6c5e9b1cc05fd7282)), closes [#287](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/287) [#285](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/285)

## [5.10.8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.7...v5.10.8) (2026-09-18)

### Bug Fixes

* **search:** filter by Jamf's own product classification, not the legacy labels ([#293](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/293)) ([5d68253](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/5d682536a836be3cac5586868b10a922882a49f3))

## [5.10.7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.6...v5.10.7) (2026-09-16)

### Dependencies

* bump @types/node from 26.4.1 to 26.5.1 ([#290](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/290)) ([960fda0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/960fda04921097e82b8b196fc3fdb43ce616bc2c))
* bump typescript-eslint from 8.69.0 to 8.70.0 ([#292](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/292)) ([9f75df3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9f75df39837195c4a8ea7ceb9f319801cba9b892))

## [5.10.6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.5...v5.10.6) (2026-09-15)

### Bug Fixes

* **registry:** keep every product Jamf files a publication under ([#288](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/288)) ([fd048a6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/fd048a6708010b3c4e925a6ad7e20731ab1df10b)), closes [#282](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/282) [#199](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/199)

## [5.10.5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.4...v5.10.5) (2026-09-14)

### Bug Fixes

* **sources:** stop losing content from support.jamf.com articles, and hold it to a live contract ([#284](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/284)) ([ea67b82](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ea67b822c2516d9159009bb8f89e744e5638d7a7)), closes [#280](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/280) [#281](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/281)

## [5.10.4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.3...v5.10.4) (2026-09-14)

### Bug Fixes

* **ci:** let the upstream contract check actually reach learn.jamf.com ([#279](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/279)) ([1b00daa](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1b00daab14943ae735853fa39a7846fbe2979c09)), closes [#271](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/271)

## [5.10.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.2...v5.10.3) (2026-09-09)

### Dependencies

* bump hono from 4.13.1 to 4.13.7 ([#278](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/278)) ([192a231](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/192a231a97c2060b91221930ca21dbda94cbec1a))
* bump js-yaml from 4.3.1 to 4.3.2 ([#277](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/277)) ([387505e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/387505ea3bb7effe0754742cedd557028662347b))

## [5.10.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.1...v5.10.2) (2026-09-09)

### Dependencies

* bump @types/node from 26.4.0 to 26.4.1 ([#275](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/275)) ([1cd4478](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1cd4478a6a4df5a533607ed8e8c74cb20033d791))
* bump eslint from 10.9.1 to 10.10.0 ([#276](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/276)) ([40b6d5d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/40b6d5dbf9a41decdb29fa02b6c4888aec7fa957))
* bump typescript-eslint from 8.68.0 to 8.69.0 ([#273](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/273)) ([30ddda5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/30ddda5ba7c75cb18f0c84ec6dd2529daad7cb13))

## [5.10.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.10.0...v5.10.1) (2026-09-03)

### Bug Fixes

* **deps:** clear all six Dependabot alerts on the default branch ([#270](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/270)) ([06fd780](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/06fd78005d25b0b899c97a017713e06c3514a8de))

## [5.10.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.9.0...v5.10.0) (2026-09-03)

### Features

* **app-ui:** rebuild the MCP Apps viewer on the host's design tokens ([#267](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/267)) ([ef02e2e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ef02e2ebf9c6704e911f33a38332803d1b83cfea))

### Bug Fixes

* **release:** hold the changelog preset at 9.x so releases publish again ([#268](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/268)) ([af638ac](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/af638aca9b0811cee129e21964dea767bf7bc023)), closes [#230](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/230) [#230](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/230)

### Dependencies

* bump conventional-changelog-conventionalcommits ([#230](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/230)) ([09b883a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/09b883a9ebf8bc1decadbbaeae61027b80fd37a3))
* bump zod from 4.4.3 to 4.5.4 ([#236](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/236)) ([2f9d11b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/2f9d11ba679fcbc235222e4dcbf3dbdf4cea00c4))

## [5.9.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.8.0...v5.9.0) (2026-09-02)

### Features

* **search:** surface matches from the non-Fluid-Topics sources ([#266](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/266)) ([38b8311](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/38b8311a589a2990d05694fe5f1847a991015f45)), closes [#244](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/244)

## [5.8.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.7.0...v5.8.0) (2026-09-02)

### Features

* **sources:** read the Jamf Support knowledge base ([#265](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/265)) ([b394ebc](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b394ebcba3a264af70341154d7f848c8cafc4fbb)), closes [#245](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/245) [#263](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/263)

## [5.7.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.6.0...v5.7.0) (2026-09-02)

### Features

* **toc:** browse concepts.jamf.com from its sitemap ([#264](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/264)) ([7dcd7f7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7dcd7f78490b7359f01c26e2e204abeda7b9239b)), closes [#244](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/244)

## [5.6.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.5.0...v5.6.0) (2026-09-02)

### Features

* **sources:** read concepts.jamf.com through a non-Fluid-Topics seam ([#263](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/263)) ([32977e3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/32977e3d06f82a44945a614d7172d09425812a0e)), closes [#244](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/244)

## [5.5.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.4.2...v5.5.0) (2026-09-02)

### Features

* **toc:** say when a document is not published in the requested language ([#262](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/262)) ([bd88ccc](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/bd88ccc29545ce2e2bdc3d779978a369c4541a71)), closes [#237](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/237)

## [5.4.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.4.1...v5.4.2) (2026-09-02)

### Bug Fixes

* **search:** stop collapsing version snapshots silently ([#261](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/261)) ([0b50092](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0b500925a280b710e1b8077f3eeeff4e133b8821)), closes [#240](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/240)

## [5.4.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.4.0...v5.4.1) (2026-09-02)

### Bug Fixes

* **list-products:** report the versions the registry publishes ([#260](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/260)) ([ba57b6d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ba57b6d91e9689d553cdb848e0b3fb0f1b2d44d1)), closes [#240](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/240) [#240](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/240)

## [5.4.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.3.0...v5.4.0) (2026-09-02)

### Features

* **locales:** declare every locale Jamf publishes in ([#259](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/259)) ([521b220](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/521b220c2813b57db1e0a02074a7b0b535776731))

## [5.3.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.2.0...v5.3.0) (2026-09-02)

### Features

* **products:** register the products Jamf's own metadata names ([#258](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/258)) ([74a2fc1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/74a2fc1cdbd51b122144670d77de9824f83e4bf9)), closes [#238](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/238) [#252](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/252) [#238](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/238) [#237](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/237)

## [5.2.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.1.1...v5.2.0) (2026-09-02)

### Features

* **list-products:** surface the publication axis without diluting the product list ([#257](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/257)) ([59dd578](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/59dd5781c2be6676a39eea5319a0d3b6f2bbfed2)), closes [#254](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/254) [#239](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/239) [#237](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/237)

## [5.1.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.1.0...v5.1.1) (2026-09-02)

### Dependencies

* bump @humanfs/node from 0.16.7 to 0.16.8 ([#256](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/256)) ([7a3160c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/7a3160cb5776a46597d96ea3075e6c1b7eb22b57))
* bump fast-uri from 3.1.5 to 3.1.7 ([#255](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/255)) ([8361727](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/83617275e2e13728d14939baf995c53180660466))

## [5.1.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.0.1...v5.1.0) (2026-09-02)

### Features

* **toc:** browse every Jamf publication, not just the twelve products ([#254](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/254)) ([1ee504f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1ee504fb61ed5f2bcf38d6641bc2f6333d83d8bc)), closes [#237](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/237) [#239](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/239) [#240](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/240)

## [5.0.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v5.0.0...v5.0.1) (2026-09-02)

### Bug Fixes

* **cache:** reclaim orphaned entries and abandoned writes ([#253](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/253)) ([6c3d088](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6c3d0888b3306ad76eb95ff4eb87ce33239f9edb)), closes [#248](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/248) [#247](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/247)

## [5.0.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.7...v5.0.0) (2026-09-02)

### ⚠ BREAKING CHANGES

* **cache:** `CacheProvider.get`, `.set` and `.delete` take `CacheKey`
instead of `string`. Implementers are unaffected — a `get(key: string)` method
still satisfies the interface, which is why `FileCache` needed no change — but
an embedder that calls `ctx.cache.get('my-key')` on a context it built now gets
TS2345 and must mint the key with `cacheKey()` or keep its own store. Every key
also changes format, so caches are cold after deploy; entries are orphaned
rather than migrated.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FMYa25rvY9HB3BeP55wySP

### Features

* **cache:** derive every cache key through one branded constructor ([#247](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/247)) ([967c448](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/967c448dc6b9c915fd8b74648c46032f246a164b))

## [4.3.7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.6...v4.3.7) (2026-09-02)

### Bug Fixes

* **search:** make docType and product filters return the right documents ([#246](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/246)) ([0417d96](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0417d96492117a13d2193234085e6c5b73d858a5))

## [4.3.6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.5...v4.3.6) (2026-09-02)

### Dependencies

* bump @types/node from 26.2.0 to 26.4.0 ([#232](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/232)) ([cb7bc76](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/cb7bc76c38e13f7a56cb5f359158e72d6bb64941))
* bump eslint from 10.9.0 to 10.9.1 ([#235](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/235)) ([bbe25be](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/bbe25bebb35b123f7b330b08f9b98e3d4212e2f3))
* bump tsx from 4.23.12 to 4.23.13 ([#234](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/234)) ([f59317c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f59317c366b3c2fe0338978db5d7693fa38abbff))
* bump typescript-eslint from 8.67.0 to 8.68.0 ([#233](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/233)) ([02a7963](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/02a7963397f100046198f9e4a273d810e765321b))

## [4.3.5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.4...v4.3.5) (2026-08-26)

### Dependencies

* bump @vitest/coverage-v8 from 4.1.10 to 4.1.11 ([#229](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/229)) ([a6db7a3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a6db7a3fc6797a5568f07dcf8d0fc275e24540ff))
* bump eslint from 10.8.1 to 10.9.0 ([#231](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/231)) ([176e470](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/176e470fe22e5a72444fd091de00446321daa466))
* bump vitest from 4.1.10 to 4.1.11 ([#228](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/228)) ([afb65d9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/afb65d908003eb7cabcb1e1ea517f6d3c7b10b86))

## [4.3.4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.3...v4.3.4) (2026-08-19)

### Dependencies

* bump tsx from 4.23.11 to 4.23.12 ([#225](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/225)) ([e29ef63](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e29ef63c4b8afb3d8c629c01220b09799ff742df))
* bump typescript-eslint from 8.66.0 to 8.67.0 ([#226](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/226)) ([c1832eb](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c1832eb59967e7bce34b96b42d93443a0259aa0d))

## [4.3.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.2...v4.3.3) (2026-08-12)

### Dependencies

* bump @types/node from 26.1.2 to 26.2.0 ([#222](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/222)) ([0102113](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/01021132fbbc3d775a25e156fe8e4edf9e2513aa))
* bump esbuild from 0.28.1 to 0.28.2 ([#223](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/223)) ([d533b7a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d533b7a0ba23a6121b0c6d5e48fb7e037feed21e))
* bump eslint from 10.8.0 to 10.8.1 ([#221](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/221)) ([dd51e53](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/dd51e537467160cb9be4fe8079c505068f563265))
* bump semantic-release from 25.0.8 to 25.0.9 ([#224](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/224)) ([2c9d024](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/2c9d0242bbed633ea9593ec98be2b73db2162b45))
* bump tsx from 4.23.1 to 4.23.11 ([#220](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/220)) ([1f997fc](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1f997fc2bbcbd1d7f7693d574a2d5de275b55add))
* bump typescript-eslint from 8.65.0 to 8.66.0 ([#219](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/219)) ([1ba4a96](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1ba4a969bf79927fdccfcdbd5d9288209f3902c5))

## [4.3.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.1...v4.3.2) (2026-08-09)

### Dependencies

* bump hono from 4.12.32 to 4.13.1 ([#218](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/218)) ([f2542e5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f2542e5922ac276db174c58b5de31152ad95b3dc))

## [4.3.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.3.0...v4.3.1) (2026-08-05)

### Bug Fixes

* indent the bundled TOC viewer by the depth get_toc already publishes ([#217](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/217)) ([0954d77](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0954d77aefb96e832e453d2016716d2e74f59e56)), closes [#214](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/214)
* publish the provider signals both output layers were dropping ([#216](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/216)) ([3903b06](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/3903b068803f08283a117b3df60bafaa4b990fdc)), closes [#213](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/213) [#215](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/215)

## [4.3.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.2.0...v4.3.0) (2026-08-05)

### Features

* carry entry depth in get_toc structured output ([#212](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/212)) ([bdd980b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/bdd980bcec85477565ad569309fd717bbe4491dc)), closes [#211](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/211)

## [4.2.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.1.3...v4.2.0) (2026-08-05)

### Features

* populate lastUpdated, a field that was declared and rendered but never set ([#210](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/210)) ([ac7979c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ac7979c0a59aea9f160ba195e58c0a1c185374f4))

## [4.1.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.1.2...v4.1.3) (2026-08-05)

### Bug Fixes

* match short glossary abbreviations on word boundaries, not fuzzy distance ([#209](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/209)) ([ef372f8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ef372f8ac58dfe9b03cd7c08b515e25fb80a792b)), closes [#208](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/208)

## [4.1.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.1.1...v4.1.2) (2026-08-04)

### Dependencies

* bump fast-uri from 3.1.4 to 3.1.5 ([#207](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/207)) ([4828888](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/4828888d98375de12f4d969b51919d6fcf42105a))

## [4.1.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.1.0...v4.1.1) (2026-08-04)

### Dependencies

* bump undici ([#206](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/206)) ([c838664](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c838664a997964eca699fe6c14da42ca53d38bf0))

## [4.1.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.7...v4.1.0) (2026-08-03)

### Features

* read the breadcrumb from the map TOC, the only place it exists ([#205](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/205)) ([a8192e3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a8192e3c09f3555908d353b50ce34bb64f62872e))

## [4.0.7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.6...v4.0.7) (2026-08-03)

### Bug Fixes

* point compact search at the id pair, and pin two dev-only advisories ([#203](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/203)) ([e841431](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e8414317169d1163383d1f9549ea7c505e97a407)), closes [#201](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/201) [#202](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/202)

## [4.0.6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.5...v4.0.6) (2026-08-03)

### Bug Fixes

* repair eight defects found by an external QA pass ([#200](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/200)) ([772dc5a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/772dc5abc686ecf2e4ce5c0310722bcd2e6556d5)), closes [#192](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/192) [#193](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/193) [#194](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/194) [#195](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/195) [#196](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/196) [#197](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/197) [#198](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/198) [#192](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/192) [#197](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/197)

## [4.0.5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.4...v4.0.5) (2026-08-03)

### Dependencies

* bump @semantic-release/changelog from 6.0.3 to 7.0.0 ([#174](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/174)) ([1226e5b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1226e5bf4aa515fbc690b9fc82b59db489a198c8))

## [4.0.4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.3...v4.0.4) (2026-08-03)

### Dependencies

* bump @semantic-release/git from 10.0.1 to 11.0.1 ([#185](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/185)) ([0315f33](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0315f33240293f2ce5d8f597a93ec4bedf7d21b1))

## [4.0.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.2...v4.0.3) (2026-08-03)

### Bug Fixes

* **ci:** create the major-update label before applying it ([#191](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/191)) ([c9491a4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c9491a4e7da5709953fccd1626817817743404eb))

## [4.0.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.1...v4.0.2) (2026-07-30)

### Bug Fixes

* repair three 4.0.x defects, and bring test/ under typecheck and lint ([#189](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/189)) ([3012935](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/301293571b85d0ca9a58e4e485b37015a941846f))

## [4.0.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v4.0.0...v4.0.1) (2026-07-29)

### Bug Fixes

* unbreak the 4.0.0 MCP Apps viewer, the HTTP shutdown drain, and a server-killing rejection ([#188](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/188)) ([fa8c291](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/fa8c291e604bdf13e3a78ab0dcda624d25a42625))

## [4.0.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.50...v4.0.0) (2026-07-29)

### ⚠ BREAKING CHANGES

* the `logging` capability is no longer declared and
`LoggerFactory.setServer` / `LoggingService.setServer` are removed. SEP-2577
deprecated the Logging feature in protocol revision 2026-07-28, and servers
must no longer emit `notifications/message` for requests that did not opt in.
Logs go to stderr on Node and to the platform sink on Workers. Implementations
of `LoggerFactory` must drop their `setServer` method.

`@modelcontextprotocol/sdk@1.x` cannot speak 2026-07-28 — its
`LATEST_PROTOCOL_VERSION` is pinned at `2025-11-25` and it has no
`server/discover`, no `resultType`, and no cache fields. This swaps it for
`@modelcontextprotocol/server@2.0.0` (with `@modelcontextprotocol/client` for
the test harness).

What that buys, on the wire:

- `server/discover` advertises `supportedVersions: ["2026-07-28"]`, with
  `serverInfo` in the result `_meta` envelope where the revision moved it.
- Cacheable results carry `ttlMs` / `cacheScope`. Everything served here is
  public Jamf documentation, so all six cacheable operations get an hour at
  `public` — the SDK default is `ttlMs: 0`, `cacheScope: 'private'`, i.e. no
  caching at all.
- Tools register from an explicit `TOOL_ORDER` array, so `tools/list` is
  byte-stable across calls and deploys as the revision asks.

Protocol eras are split explicitly at `/mcp`. The modern leg runs with
`legacy: 'reject'` and 2025-era requests are routed by `isLegacyRequest` to the
existing per-request transport. The SDK's built-in legacy fallback would have
worked, but it always answers over SSE — that silently changes the response
shape for clients and response caches built against `enableJsonResponse`.

stdio moves to `serveStdio`, which owns the era decision for the connection
and answers the `server/discover` probe that 2026-07-28 clients open with.

Handler contexts changed shape: progress metadata and the outbound
notification channel moved from `extra._meta` / `extra.sendNotification` to
`ctx.mcpReq._meta` / `ctx.mcpReq.notify`. `reportProgress` absorbs this, so
tool handlers are untouched. Progress remains valid — it is request-scoped and
still travels on the response stream of its own request.

Adds `test/integration/protocol-2026-07-28.test.ts`, which drives the real
handler and asserts on bytes rather than internals: discovery, cache hints,
tool ordering, envelope enforcement, and the 2025 handshake.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FFWq13wpqNjcmkz6T99dJi

* fix(pkg): make @modelcontextprotocol/server a peer dependency

This package hands `McpServer` instances to its consumers, and those consumers
pass them to `createMcpHandler` from their own SDK copy. When the two resolve
to different copies of the SDK the modern (2026-07-28) leg dies with an
obscure `Cannot read properties of undefined (reading 'includes')` — the
instance was built by one module's `Protocol` and inspected by another's.

Caught while wiring a downstream consumer: a local `file:` link
gave the two packages separate SDK copies and every 2026-07-28 request
returned 500. A peer dependency makes the single-copy requirement explicit
instead of relying on the consumer's tree happening to hoist.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FFWq13wpqNjcmkz6T99dJi

* feat(apps): render search, TOC and articles in an MCP App

Adds the MCP Apps extension (`io.modelcontextprotocol/ui`). Hosts that
negotiate it render `jamf_docs_search`, `jamf_docs_get_toc` and
`jamf_docs_get_article` results as an interactive viewer in the conversation:
search hits are clickable through to the article, TOC entries open in place,
and articles carry section navigation and a back stack. Hosts that don't
negotiate it ignore the metadata and get exactly the markdown they got before,
so this is purely additive.

All three tools point at ONE `ui://jamf-docs/app.html`. The app picks its view
from the shape of the structured content it is handed — `results` for a
search, `entries` for a TOC, `content` for an article — which keeps a single
~390 kB bundle on the wire instead of three near-identical copies. That size
is the ext-apps `App` class; it is why sharing the resource matters.

Hosts render `ui://` resources in a sandboxed iframe under a deny-by-default
CSP, so the document has to carry its own script and styles — nothing external
loads. And the resource is served from Cloudflare Workers as well as Node,
which has no filesystem. Both constraints land on the same answer: bundle at
build time and emit the HTML as a committed TypeScript module, so `tsc` alone
still builds the package and consumers never need esbuild.

Documentation text is escaped before any markup is applied; the markdown
formatter only re-introduces tags it generated itself. External links are
handed to the host via `sendOpenLink` rather than navigated, since the iframe
cannot open tabs.

The wire tests turned up a client-facing gotcha worth knowing: SEP-2243 binds
`Mcp-Name` to the body, so `resources/read` and `tools/call` are rejected with
`-32020` unless the header repeats `params.uri` / `params.name`. Covered by a
negative test.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FFWq13wpqNjcmkz6T99dJi

* test: account for the app resource in resources/list

The MCP Apps commit added a third resource, so the two assertions that
hard-coded "exactly the two jamf:// JSON resources" broke: one on the count,
one on every resource being `application/json`.

Split rather than loosened — the mime-type check now covers the `jamf://` data
resources specifically, and the app resource gets its own assertion for
`text/html;profile=mcp-app`. A blanket "some mime type is defined" would have
stopped catching the thing the original test was for.

Missed locally because this file only runs against a built `dist/`, which I
had not rebuilt after the apps change.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FFWq13wpqNjcmkz6T99dJi

* refactor(http): let the SDK own both protocol eras

The previous wiring ran the entry with `legacy: 'reject'` and hand-routed
2025-era traffic to its own transport, purely so legacy responses stayed a
single JSON body instead of the SSE stream the SDK's fallback produces. That
is not a protocol requirement — the 2025 Streamable HTTP binding already
requires clients to accept `text/event-stream` — it was accommodation for
tests that called `res.json()`.

Dropping it removes the whole second serving path: `legacy: 'stateless'`, one
factory, the SDK classifies the era. Tests now read the response the way a
client does, via a shared `readJsonRpc` helper that handles either framing, so
they assert on the JSON-RPC message rather than on the transport's choice.

`HttpHandlerConfig.enableJsonResponse: boolean` becomes
`responseMode: 'auto' | 'sse' | 'json'`, the vocabulary the SDK actually uses,
and the default moves to `'auto'`. That is a behaviour improvement, not just a
rename: `'json'` silently discards anything emitted before the result, so the
old default was dropping every progress notification these tools report.
`'auto'` sends a plain JSON body when there is nothing mid-call and upgrades
to a stream when there is.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01FFWq13wpqNjcmkz6T99dJi

### Features

* serve MCP 2026-07-28 via SDK v2 ([#187](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/187)) ([983b134](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/983b1342f72f5733842e2a7a79372bc177c77ce3))

## [3.0.50](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.49...v3.0.50) (2026-07-29)

### Dependencies

* bump postcss from 8.5.16 to 8.5.24 ([#186](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/186)) ([91bed1c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/91bed1cb68f017f4ce4331cede1223a14ef85657))

## [3.0.49](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.48...v3.0.49) (2026-07-29)

### Dependencies

* bump @types/node from 26.1.1 to 26.1.2 ([#183](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/183)) ([e3d2089](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e3d208988b4059a8490133b99a771f4e9ce293f6))
* bump eslint from 10.7.0 to 10.8.0 ([#184](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/184)) ([4467b74](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/4467b7421697a552baf49dc5072a5de076293648))

## [3.0.48](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.47...v3.0.48) (2026-07-22)

### Dependencies

* bump fast-uri from 3.1.2 to 3.1.4 ([#179](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/179)) ([e0e1179](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e0e117995bda075a4b1d799be98a1bd31659c7c7))
* bump hono from 4.12.25 to 4.12.31 ([#180](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/180)) ([625ff31](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/625ff310cbb7cbb7ed93a056791b73e3bff093ed))

## [3.0.47](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.46...v3.0.47) (2026-07-22)

### Dependencies

* bump semantic-release from 25.0.7 to 25.0.8 ([#176](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/176)) ([fd8e5b2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/fd8e5b21d599e58eedc6031102ad2ad10734d192))
* bump typescript-eslint from 8.64.0 to 8.65.0 ([#177](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/177)) ([469920e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/469920e4d8e630205b8c0fdadf4f2ee148d7b9ea))

## [3.0.46](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.45...v3.0.46) (2026-07-21)

### Dependencies

* bump body-parser from 2.2.2 to 2.3.0 ([#173](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/173)) ([18847c0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/18847c00b3129e58c9fe96a6fbc5d302d4bb62ee))

## [3.0.45](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.44...v3.0.45) (2026-07-21)

### Dependencies

* bump brace-expansion from 5.0.6 to 5.0.7 ([#172](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/172)) ([ac6a12d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ac6a12d4412be06fc69502011e1abbed3aeb1844))

## [3.0.44](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.43...v3.0.44) (2026-07-15)

### Dependencies

* bump @types/node from 26.1.0 to 26.1.1 ([#171](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/171)) ([6459b15](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6459b1518d8339bc70d2da2f86025192b1e7586b))
* bump eslint from 10.6.0 to 10.7.0 ([#165](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/165)) ([0853f6e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0853f6efb9b5344d9600c88365ea4af431cf30bd))
* bump fuse.js from 7.4.2 to 7.5.0 ([#170](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/170)) ([c705c02](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c705c02031a3d1d20c6136796f5990ddf4fdbd7b))
* bump semantic-release from 25.0.5 to 25.0.7 ([#169](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/169)) ([6953e4d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6953e4d72c5374e59820a1d85b5747ea8b1d04cf))
* bump tsx from 4.23.0 to 4.23.1 ([#166](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/166)) ([eae6135](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/eae61353ddb162792dba7abfbb803132a2562744))
* bump typescript-eslint from 8.63.0 to 8.64.0 ([#167](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/167)) ([736b8bf](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/736b8bf1e231d744e2bb01625f7c754a5ba50dc0))

## [3.0.43](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.42...v3.0.43) (2026-07-08)

### Dependencies

* bump @types/node from 26.0.1 to 26.1.0 ([#160](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/160)) ([8cf5e08](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8cf5e08e02162483469171646d626a2dde7c0ce9))
* bump @vitest/coverage-v8 from 4.1.9 to 4.1.10 ([#163](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/163)) ([9711046](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/97110461139baaa929f391850b140177442be3c3))
* bump tsx from 4.22.4 to 4.23.0 ([#159](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/159)) ([9c1e259](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9c1e259a32bef11ad5130066eb454cd53dc1b85c))
* bump typescript-eslint from 8.62.1 to 8.63.0 ([#158](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/158)) ([ff0acae](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ff0acae7b55b73f5714e9ce5c442fe85300f8fd1))
* bump vitest from 4.1.9 to 4.1.10 ([#162](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/162)) ([b748ca7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b748ca7b212d38d545a638d83eddd16fbe29b6ba))

## [3.0.42](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.41...v3.0.42) (2026-07-03)

### Bug Fixes

* **transport:** isolate McpServer per HTTP request to fix concurrency crash ([#156](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/156)) ([6349175](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6349175fec64c50b9e6d8ba43d81b5b70603787d))

## [3.0.41](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.40...v3.0.41) (2026-07-03)

### Bug Fixes

* **deps:** patch undici <6.27.0 bundled in npm (dependabot) ([#157](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/157)) ([137ed04](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/137ed0458587d9c341097267a2be8f73a31e4d0c))

## [3.0.40](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.39...v3.0.40) (2026-07-01)

### Dependencies

* bump @types/node from 26.0.0 to 26.0.1 ([#155](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/155)) ([a1bd0c3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a1bd0c3b5f048ed5c6571b22d051a636e269357d))
* bump eslint from 10.5.0 to 10.6.0 ([#152](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/152)) ([80abaa6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/80abaa662c38dfbaf2541c7091af8b88ab7762e9))
* bump typescript-eslint from 8.62.0 to 8.62.1 ([#154](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/154)) ([4664706](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/466470634517d08d9a643b782277c3a9e7016134))

## [3.0.39](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.38...v3.0.39) (2026-06-24)

### Bug Fixes

* **maps:** deterministic latest resolution + harden tests vs Jamf upstream drift ([#149](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/149)) ([a438de7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a438de75cb081c7acfc4793526031816002da4ac))

## [3.0.38](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.37...v3.0.38) (2026-06-24)

### Dependencies

* bump @types/node from 25.9.3 to 26.0.0 ([#145](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/145)) ([a36ba45](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a36ba45f84b13187d2a6280b937d6d8a308ca68d))

## [3.0.37](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.36...v3.0.37) (2026-06-24)

### Bug Fixes

* **search:** restore non-Pro product results after Jamf unversioned-docs migration ([#146](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/146)) ([50f15ff](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/50f15ffc111ce1fbef835d5bc02307f905325a00))

## [3.0.36](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.35...v3.0.36) (2026-06-24)

### Bug Fixes

* **deps:** patch undici and ip-address security advisories ([#147](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/147)) ([c5ea955](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c5ea9554feac34108562687e3009f0d70e0c1250))

## [3.0.35](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.34...v3.0.35) (2026-06-24)

### Dependencies

* bump typescript-eslint from 8.61.1 to 8.62.0 ([#144](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/144)) ([55d73fa](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/55d73fa38624df7c6da8bdb3a26abe3f5f40b16b))

## [3.0.34](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.33...v3.0.34) (2026-06-17)

### Dependencies

* bump tar and npm ([#142](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/142)) ([1f129a1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1f129a199ac811baadc6440565a69bce82337186))

## [3.0.33](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.32...v3.0.33) (2026-06-17)

### Dependencies

* bump js-yaml from 4.1.1 to 4.2.0 ([#141](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/141)) ([8bd011d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8bd011d626683a0286e67ad6d421a74c1e98ecca))

## [3.0.32](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.31...v3.0.32) (2026-06-17)

### Dependencies

* bump hono from 4.12.23 to 4.12.25 ([#140](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/140)) ([0e6c742](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0e6c742e78361cae7ebc8e3708d1da8877f1efb2))

## [3.0.31](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.30...v3.0.31) (2026-06-17)

### Dependencies

* bump @types/node from 25.9.2 to 25.9.3 ([#134](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/134)) ([d7caa31](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d7caa31d64b33e6bf6ae2d361f4122bd25398035))
* bump @vitest/coverage-v8 from 4.1.8 to 4.1.9 ([#139](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/139)) ([77c67b8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/77c67b84786a5051910d176e692035769c15e33e))
* bump eslint from 10.4.1 to 10.5.0 ([#137](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/137)) ([8bd7e35](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8bd7e359bbd24e4715d9eda9e39b0b47d4f6566d))
* bump semantic-release from 25.0.3 to 25.0.5 ([#136](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/136)) ([8f65b0d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8f65b0d35f87c0129b69ff3a8c818eed2620bcce))
* bump typescript-eslint from 8.61.0 to 8.61.1 ([#135](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/135)) ([9719b6f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9719b6f0922faa12870f5b425f71fe601b2089d9))
* bump vitest from 4.1.8 to 4.1.9 ([#138](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/138)) ([ecea266](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ecea26641c2186a44542b37debb6703d387ecca6))

## [3.0.30](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.29...v3.0.30) (2026-06-13)

### Dependencies

* bump esbuild from 0.28.0 to 0.28.1 ([#133](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/133)) ([747997f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/747997f767aa773a6276d1d76554244881080d86))

## [3.0.29](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.28...v3.0.29) (2026-06-10)

### Dependencies

* bump @types/node from 25.9.1 to 25.9.2 ([#130](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/130)) ([e50d34b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e50d34b82363742750ad8bea490dc55a86d35a0f))
* bump fuse.js from 7.4.1 to 7.4.2 ([#131](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/131)) ([afb1449](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/afb1449f00caabbcd0da16314f3a5bdf4702ef74))
* bump typescript-eslint from 8.60.1 to 8.61.0 ([#132](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/132)) ([8bb9db7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8bb9db77c22ad68042f59a97e3b0e727c59ec75e))

## [3.0.28](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.27...v3.0.28) (2026-06-04)

### Dependencies

* bump hono from 4.12.18 to 4.12.23 ([#128](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/128)) ([6284e9a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6284e9a28c7525bf8da45294957ed5587908a26d))

## [3.0.27](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.26...v3.0.27) (2026-06-04)

### Dependencies

* bump eslint from 10.4.0 to 10.4.1 ([#126](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/126)) ([66cdf41](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/66cdf416068f8b55671247b262999f88f63f6fcd))
* bump fuse.js from 7.3.0 to 7.4.1 ([#127](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/127)) ([f139847](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f1398473d9f0121f27f6da42cccdbcd0fc69ded6))
* bump typescript-eslint from 8.60.0 to 8.60.1 ([#125](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/125)) ([70c03a9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/70c03a98702abb0bd72e6e07e22b5955de0bbdfb))

## [3.0.26](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.25...v3.0.26) (2026-06-04)

### Dependencies

* bump @vitest/coverage-v8 from 4.1.7 to 4.1.8 ([#122](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/122)) ([bba6884](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/bba68849df71b4c5ca6b16014eb1901bd84e0ee7))
* bump tsx from 4.22.3 to 4.22.4 ([#124](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/124)) ([9bd275e](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9bd275ed692e605ef321f2fe393ae53263b382dc))
* bump vitest from 4.1.7 to 4.1.8 ([#123](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/123)) ([2bad5fc](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/2bad5fcd2f5ade30d9cba1e2eb7ade8f89218b93))

## [3.0.25](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.24...v3.0.25) (2026-05-27)

### Dependencies

* bump @vitest/coverage-v8 from 4.1.6 to 4.1.7 ([#121](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/121)) ([20e21f6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/20e21f6a7141d392e79fcbdb62959133fd60cb50))
* bump typescript-eslint from 8.59.4 to 8.60.0 ([#120](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/120)) ([9e58192](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9e58192bb06883954ba1d516aeb98cf2f7004f0e))
* bump vitest from 4.1.6 to 4.1.7 ([#119](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/119)) ([4f220e9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/4f220e9cf8ccbf9630cd004f315c02df24bbac3f))

## [3.0.24](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.23...v3.0.24) (2026-05-23)

### Dependencies

* bump qs from 6.15.0 to 6.15.2 ([#118](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/118)) ([8fcf841](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8fcf841e0a190369ab01911ad945786b19bbcf2b))

## [3.0.23](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.22...v3.0.23) (2026-05-20)

### Dependencies

* bump @types/node from 25.7.0 to 25.9.1 ([#115](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/115)) ([f0f932b](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f0f932b4ba8067a3b975c70b005edcf1376fffd2))
* bump eslint from 10.3.0 to 10.4.0 ([#116](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/116)) ([db2ff54](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/db2ff5453adcce02f07651494dc9b72e056cde46))
* bump tsx from 4.21.0 to 4.22.3 ([#114](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/114)) ([e177835](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e177835f92b363a22fa8074df19f4c8cef111ae9))
* bump typescript-eslint from 8.59.3 to 8.59.4 ([#117](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/117)) ([e8a18bc](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e8a18bc94cf3983ec6e0472ed1958150e803e774))

## [3.0.22](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.21...v3.0.22) (2026-05-13)

### Dependencies

* bump @types/node from 25.6.0 to 25.7.0 ([#113](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/113)) ([d75e174](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/d75e174c5856f0d532edf86aabd85ca22f4b96d9))
* bump @vitest/coverage-v8 from 4.1.5 to 4.1.6 ([#110](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/110)) ([844dd30](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/844dd3091d3578a277a9333d652bb3523c494b85))
* bump typescript-eslint from 8.59.2 to 8.59.3 ([#112](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/112)) ([60433b4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/60433b4979ea00a368577084ebf2375d12dec942))
* bump vitest from 4.1.5 to 4.1.6 ([#111](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/111)) ([72b2de3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/72b2de36b60649aab9ab8ea46be57186e19555c7))

## [3.0.21](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.20...v3.0.21) (2026-05-11)

### Bug Fixes

* **search:** correct topic hint list and expand examples for jamf_docs_search ([#109](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/109)) ([9cb60d8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9cb60d8c8b3e4f145da3d0f8ea4ac6f68960672e))

## [3.0.20](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.19...v3.0.20) (2026-05-09)

### Dependencies

* bump fast-uri from 3.1.0 to 3.1.2 ([#108](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/108)) ([6504930](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6504930e1426e4ca2b095d8b5ef6b4e031bfb129))

## [3.0.19](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.18...v3.0.19) (2026-05-08)

### Dependencies

* bump hono from 4.12.14 to 4.12.18 ([#107](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/107)) ([88b3292](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/88b3292f6156c2f4f72515f383634d3d10b5f21d))

## [3.0.18](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.17...v3.0.18) (2026-05-06)

### Dependencies

* bump eslint from 10.2.1 to 10.3.0 ([#106](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/106)) ([848d439](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/848d439cfe6401e187ce65f8954cc94d554edd4e))
* bump typescript-eslint from 8.59.1 to 8.59.2 ([#104](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/104)) ([b293f6d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b293f6d2b588bda79868680aba5ac6bb279a3238))
* bump zod from 4.3.6 to 4.4.3 ([#105](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/105)) ([0417010](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0417010793ac6c8af463600230b26a6a3e4aa3f2))

## [3.0.17](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.16...v3.0.17) (2026-04-29)

### Dependencies

* bump typescript-eslint from 8.59.0 to 8.59.1 ([#103](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/103)) ([25b4390](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/25b439088b1e74e7d2b4aa59361255eec8c4c74d))

## [3.0.16](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.15...v3.0.16) (2026-04-22)

### Dependencies

* bump eslint from 10.2.0 to 10.2.1 ([#100](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/100)) ([98824ad](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/98824ada71c58d9ebedbe18cdb03a734d9412e83))
* bump typescript from 6.0.2 to 6.0.3 ([#101](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/101)) ([e182cba](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e182cbaffcacc8b06a47e9b9c1843f33518d5751))
* bump typescript-eslint from 8.58.2 to 8.59.0 ([#99](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/99)) ([e6f5f73](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/e6f5f7382ef1089aac086daf38cbbe243311d7cf))
* bump vitest from 4.1.4 to 4.1.5 ([#98](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/98)) ([a0dffbc](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a0dffbc0dbe7e65e9792b24bb7a8b99e711d2f82))

## [3.0.15](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.14...v3.0.15) (2026-04-16)

### Dependencies

* bump hono from 4.12.12 to 4.12.14 ([#97](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/97)) ([8303fc8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/8303fc843bd11b673fdab396218901d5ea567f20))

## [3.0.14](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.13...v3.0.14) (2026-04-15)

### Dependencies

* bump @types/node from 25.5.2 to 25.6.0 ([#94](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/94)) ([fde6175](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/fde61756b511e1611ef3d7ccf67d79848cebd959))
* bump @vitest/coverage-v8 from 4.1.3 to 4.1.4 ([#95](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/95)) ([9090e8a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9090e8a697efcc9979d7266fd322aa008c480ea8))
* bump typescript-eslint from 8.58.0 to 8.58.2 ([#93](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/93)) ([3b53994](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/3b53994efaf1120ce3046a3b9e0d28a001c827a8))
* bump vitest from 4.1.3 to 4.1.4 ([#96](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/96)) ([3241d45](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/3241d456f7e4f81e1851f22ca8af3b35c422b903))

## [3.0.13](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.12...v3.0.13) (2026-04-08)

### Dependencies

* bump hono from 4.12.9 to 4.12.12 ([#91](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/91)) ([b709b29](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b709b29bdbe8b8466c606d379e184a0abfdb051c))

## [3.0.12](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.11...v3.0.12) (2026-04-08)

### Dependencies

* bump @hono/node-server from 1.19.11 to 1.19.13 ([#90](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/90)) ([9f14a17](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9f14a17426ee17a2e7075278ea6e7319c8dfe6ce))

## [3.0.11](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.10...v3.0.11) (2026-04-08)

### Dependencies

* bump @types/node from 25.5.0 to 25.5.2 ([#89](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/89)) ([47cb48a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/47cb48a517ec3636be4a16ad247df260bf8973ea))
* bump @vitest/coverage-v8 from 4.1.2 to 4.1.3 ([#88](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/88)) ([c43297d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c43297d6e0923a378cf0c826111b7164f0febdd8))
* bump eslint from 10.1.0 to 10.2.0 ([#85](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/85)) ([264263d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/264263da267368f64b02c23a0e0ec9a946a0d069))
* bump fuse.js from 7.1.0 to 7.3.0 ([#84](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/84)) ([361bcec](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/361bcecf5bea5f58b100ef31c04d6b5149baa8fb))
* bump turndown from 7.2.2 to 7.2.4 ([#87](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/87)) ([b8f667c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b8f667c0572f94faee6df29c667604c01a2d8b32))
* bump vitest from 4.1.2 to 4.1.3 ([#86](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/86)) ([bbdd51d](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/bbdd51d198ef577090dbfcfe1a3127cd0d6852f9))

## [3.0.10](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.9...v3.0.10) (2026-04-06)

### Dependencies

* bump vite from 8.0.3 to 8.0.5 ([#81](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/81)) ([b8dc648](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b8dc648a9d5f528599eb1e6e7ad0f79ea2f2c2ab))

## [3.0.9](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.8...v3.0.9) (2026-04-06)

### Bug Fixes

* use FT metadata title instead of HTML h1 for article titles ([#80](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/80)) ([ee252fa](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ee252fa35912e5165b29e3d798e412ae5859c7c3))

## [3.0.8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.7...v3.0.8) (2026-04-06)

### Refactoring

* FT service layer improvements ([#79](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/79)) ([6796731](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6796731c359ddbe55a82d2900682c4cb9ddd034a))

## [3.0.7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.6...v3.0.7) (2026-04-04)

### Refactoring

* replace monolithic scraper with Fluid Topics service layer ([#78](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/78)) ([ed63fb0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ed63fb0db4164a423235bd7ea87406711e3b4591))

## [3.0.6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.5...v3.0.6) (2026-04-02)

### Refactoring

* let SearchProvider return raw results, core handles pipeline ([#76](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/76)) ([21fdd46](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/21fdd460631bbc4aa9d644ea409eb5e94f97f4b4))

## [3.0.5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.4...v3.0.5) (2026-04-02)

### Dependencies

* bump lodash from 4.17.23 to 4.18.1 ([#75](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/75)) ([68e8406](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/68e84068c9057ad90f8c3d3134fef1b290754138))

## [3.0.4](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.3...v3.0.4) (2026-04-02)

### Dependencies

* bump lodash-es from 4.17.23 to 4.18.1 ([#74](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/74)) ([62029ef](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/62029ef08e0c1ea6c6c87b21cf45a04b7d01d96d))

## [3.0.3](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.2...v3.0.3) (2026-04-01)

### Dependencies

* bump conventional-changelog-conventionalcommits ([#72](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/72)) ([34557d8](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/34557d857d8be2374ca57298893ed416cb76922f))

## [3.0.2](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.1...v3.0.2) (2026-04-01)

### Dependencies

* bump @modelcontextprotocol/sdk from 1.28.0 to 1.29.0 ([#68](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/68)) ([a911057](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/a91105709d66e19f64b6a62312da556d6f29bb6a))
* bump @types/node from 25.1.0 to 25.5.0 ([#69](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/69)) ([1abfdee](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/1abfdeefadb6bfc0f4db06b0c836fb49c6eec0e3))
* bump typescript-eslint from 8.57.2 to 8.58.0 ([#70](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/70)) ([0fe0445](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/0fe044559bcc02c904b3e54f26cdb241ba552f22))

## [3.0.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v3.0.0...v3.0.1) (2026-03-31)

### Bug Fixes

* prevent sanitizeErrorMessage from mangling URLs into https:<path> ([c858128](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/c8581288a453f50f41b215789d97a1151c321770))

## [3.0.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v2.0.0...v3.0.0) (2026-03-30)

### ⚠ BREAKING CHANGES

* Tool registration and service function signatures now
require a ServerContext parameter for dependency injection.

Core changes:
- Define platform interfaces: CacheProvider, MetadataStore, LoggerFactory
- Add ServerContext DI container and createMcpServer() factory function
- Replace axios with native fetch (httpGetText/httpGetJson/HttpError)
- Remove all process.env access from core — moved to platforms/node
- Add package.json exports for ./core and ./platforms/node sub-paths
- Add TypeScript declarations for all export paths

Platform Node.js:
- FileCache implements CacheProvider (fs/path/crypto)
- NodeMetadataStore implements MetadataStore
- NodeLoggerFactory implements LoggerFactory (stderr + MCP notifications)
- createNodeConfig() reads process.env with validation

Dependencies:
- Remove axios (replaced by global fetch)
- Update @modelcontextprotocol/sdk to 1.28.0
- Set engines.node >= 18.11

The public API (bin entry, MCP tools, resources, prompts) is unchanged.
All 1116 tests pass across unit, integration, and E2E suites.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>

* fix: resolve search product filter regression, list_products gap, and dedup residuals

- list_products: stop filtering out products with unavailable TOC — all 12
  products now always appear, with hasContent marking availability status
- search: send product searchLabel as API `label` param to Zoomin so
  server-side filtering works for jamf-routines, jamf-trust, etc.
- dedup: add title-based fallback key in deduplicateByLatestVersion() to
  catch cross-version duplicates when page slugs differ but titles match

Verified via E2E: jamf-routines search returns 5 Routines articles (no
relaxation), jamf-trust returns 5 Trust articles, FileVault shows 0
cross-version duplicates.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>

* feat: add provider injection interfaces and selective tool registration

Add optional data-source provider interfaces (SearchProvider, ArticleProvider,
GlossaryProvider, TocProvider) to ServerContext, enabling external projects to
inject custom backends (e.g., Vectorize, R2, D1) without modifying core code.
Each provider uses null-fallthrough pattern — return null to use default impl.

Also add CreateServerOptions with tools whitelist to createMcpServer(), allowing
selective tool registration. Refactor interfaces.ts into interfaces/ directory
with domain-specific files (cache, metadata, logger, providers).

Remove 2 stale integration tests for jamf-routines (now has content upstream).

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>

* fix: use explicit undefined check to satisfy strict-boolean-expressions lint

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>

### Features

* provider injection interfaces & selective tool registration ([#61](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/61)) ([db01a30](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/db01a30eed38752afad0ea305b24b7555c5859ec))

## [2.0.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.5.1...v2.0.0) (2026-03-30)

### ⚠ BREAKING CHANGES

* Tool registration and service function signatures now
require a ServerContext parameter for dependency injection.

Core changes:
- Define platform interfaces: CacheProvider, MetadataStore, LoggerFactory
- Add ServerContext DI container and createMcpServer() factory function
- Replace axios with native fetch (httpGetText/httpGetJson/HttpError)
- Remove all process.env access from core — moved to platforms/node
- Add package.json exports for ./core and ./platforms/node sub-paths
- Add TypeScript declarations for all export paths

Platform Node.js:
- FileCache implements CacheProvider (fs/path/crypto)
- NodeMetadataStore implements MetadataStore
- NodeLoggerFactory implements LoggerFactory (stderr + MCP notifications)
- createNodeConfig() reads process.env with validation

Dependencies:
- Remove axios (replaced by global fetch)
- Update @modelcontextprotocol/sdk to 1.28.0
- Set engines.node >= 18.11

The public API (bin entry, MCP tools, resources, prompts) is unchanged.
All 1116 tests pass across unit, integration, and E2E suites.

Co-authored-by: Claude Opus 4.6 (1M context) <noreply@anthropic.com>

### Refactoring

* decouple core from Node.js for multi-platform support ([#60](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/60)) ([61f2c3a](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/61f2c3af1f24a646b22f92a09396b26acbdb89c3))

## [1.5.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.5.0...v1.5.1) (2026-03-30)

### Bug Fixes

* resolve 5 verified issues with section IDs, search dedup, pagination, related URLs, and locale handling ([819ec0f](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/819ec0f83df97e03c850dd851de3a3180c9ceda7)), closes [#section](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/section)

## [1.5.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.4.1...v1.5.0) (2026-03-29)

### Features

* MCP server enhancements — logging, llms.txt, glossary, batch articles, progress notifications ([#58](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/58)) ([88d59c6](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/88d59c681d7f15b39defd615ddd8883134958a7d))

## [1.4.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.4.0...v1.4.1) (2026-03-29)

### Refactoring

* extract product slug utility, TOC search fallback, and cleanup ([#56](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/56)) ([f434077](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f43407778d0c7c257de22d51f29c601a6c79b0a0))

## [1.4.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.3.1...v1.4.0) (2026-03-29)

### Features

* add multi-locale support and security hardening ([#55](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/55)) ([ba76f50](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/ba76f507e6b89770d6a63e05f792e5aeeb096328))

## [1.3.1](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.3.0...v1.3.1) (2026-03-29)

### Dependencies

* bump path-to-regexp from 8.3.0 to 8.4.0 ([#53](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/53)) ([b1a348c](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/b1a348c9f53662c4237b4be07388cf995db2aa2d))

## [1.3.0](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/compare/v1.2.0...v1.3.0) (2026-03-27)

### Features

* migrate to semantic-release for automated versioning ([#51](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/51)) ([6f3c4a7](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/6f3c4a7b48ac306f7addbf122939335a2abf2fc4))

### Bug Fixes

* use GitHub App token for semantic-release push ([#52](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/52)) ([f48a3d5](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/f48a3d50993c3fa49e7c987f0937cfeebeca62d4))

### Dependencies

* bump @vitest/coverage-v8 from 4.0.18 to 4.1.0 ([#42](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/42)) ([9493891](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/9493891579494950e7db421c89df37b5230e0939))
* bump typescript-eslint from 8.56.1 to 8.57.1 ([#40](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/issues/40)) ([190e7be](https://github.com/GET-Technology-Inc/jamf-docs-mcp-server/commit/190e7be0be33b85d1abc6fc9b7ac07d09b54acc3))

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-03-25

### Added

- **HTTP/SSE Transport**: `--transport http` flag with Streamable HTTP server support
  - `npm run start:http` for HTTP mode, default stdio unchanged
  - CLI argument parsing (`--port`, `--host`, `--transport`)

- **MCP Prompts**: 3 prompt templates for AI-guided workflows
  - `jamf_troubleshoot` — guided troubleshooting with product/keyword input
  - `jamf_setup_guide` — step-by-step product setup guidance
  - `jamf_compare_versions` — version comparison for migration planning

- **Completions**: Auto-complete support for product, topic, and version fields in tool inputs

- **Resource Templates**: Dynamic resources with URI templates
  - `jamf://products/{productId}/toc` — product table of contents
  - `jamf://products/{productId}/versions` — available documentation versions

- **Output Schemas**: Structured output for `get_article` and `get_toc` tools via `structuredContent`

- **Server Instructions**: AI-facing usage guide embedded in server metadata (tool usage order, output modes, token management)

- **Server Icon**: 32x32 PNG base64 data URI in server metadata

- **9 New Products**: Jamf Now, Jamf Safe Internet, Jamf Insights, RapidIdentity, Jamf Trust, Jamf Routines, Self Service+, Jamf App Catalog

- **Doc Type Filter**: New `docType` parameter on search (documentation, release-notes, install-guide, technical-paper, configuration-guide, training)

- **Progress Reporting**: `reportProgress()` on article fetch and TOC operations

### Changed

- **LRU Cache**: Memory cache now bounded with LRU eviction (configurable `CACHE_MAX_ENTRIES`, default 500)
- **SHA-256 Cache Keys**: Replaced MD5 with SHA-256 for cache key hashing
- **Concurrent Metadata Fetch**: `Promise.all` with internal error handling for parallel product metadata loading
- **Cache Entry Validation**: Zod schema validation on disk cache reads
- **Atomic Cache Writes**: Write to `.tmp` then rename to prevent corruption

### Security

- URL hostname allowlist validation — rejects search results from unexpected domains
- Markdown injection prevention (`sanitizeMarkdownText`, `sanitizeMarkdownUrl`)
- Cache directory path traversal protection (rejects `../`, sensitive system paths)
- Bundle ID validation pattern (regex whitelist)
- HTTP header injection prevention (CRLF stripping in env vars)
- Error message sanitization — no internal details leaked to clients
- `stripHtml` iteration cap (max 10) to prevent CPU exhaustion
- CI workflow: `permissions: contents: read` (least privilege)
- `getEnvNumber` min/max bounds validation

### Dependencies

- `@modelcontextprotocol/sdk`: `^1.0.0` → `^1.27.1`
- `axios`: `^1.7.0` → `^1.13.6`
- `eslint`: `10.x` → `9.x` (typescript-eslint 8.x compatibility)

### Tests

- ~30 new test files covering tools, services, schemas, prompts, resources, transport, utils
- E2E test for HTTP transport lifecycle
- Integration tests for server instructions, icons, prompts, completions, resource templates
- Total: 848 tests (29 test files)

## [1.1.0] - 2025-01-29

### Added

- **MCP Resources**: Static reference data accessible without tool calls
  - `jamf://products` - List of products with dynamic version info and available versions
  - `jamf://topics` - Topic categories for filtering searches

- **Dynamic metadata service**: Fetches latest product versions and TOC categories from API
  - Automatic version detection (e.g., Jamf Pro 11.24.0)
  - TOC-based topic discovery from all 4 products
  - 24-hour caching with fallback to static constants

- **Version query support**: Query documentation for specific product versions
  - `jamf_docs_get_toc` now supports `version` parameter
  - Automatic discovery of available versions per product
  - Example: `version: "11.13.0"` for Jamf Pro historical docs

- **Compact output mode**: New `outputMode` parameter for all tools
  - `outputMode: "compact"` returns token-efficient, brief output
  - `outputMode: "full"` (default) returns detailed output
  - Search: Single-line results vs full cards with metadata
  - Article: Minimal metadata vs full breadcrumb and section lists
  - TOC: Flat list vs nested hierarchy with children
  - List Products: Simple ID/name list vs full descriptions

- **Summary-only article retrieval**: New `summaryOnly` parameter for `jamf_docs_get_article`
  - Returns article summary (first paragraph) instead of full content
  - Includes article outline with token estimates per section
  - Shows estimated read time and total token count
  - Token-efficient way to preview articles before fetching full content

- **Search suggestions**: Helpful suggestions when search returns no results
  - Simplified query suggestions (removes stop words)
  - Alternative keywords based on synonym dictionary
  - Relevant topic filter suggestions
  - Tips for improving search results

### Changed

- Refactored `get-toc.ts` to reduce cyclomatic complexity
  - Extracted formatting functions: `renderTocEntry`, `formatTocCompact`, `formatTocFull`

### Tests

- Added `test/unit/search-suggestions.test.ts` (22 tests)
- Added `test/unit/tokenizer-summary.test.ts` (16 tests)
- Added 10 integration tests for new features
- Total: 99 tests (66 unit + 33 integration)

## [1.0.0] - 2025-01-21

### Added

- Initial release of Jamf Docs MCP Server
- **jamf_docs_list_products**: List all available Jamf products and documentation topics
- **jamf_docs_search**: Search across Jamf documentation with product and topic filtering
- **jamf_docs_get_article**: Retrieve full article content with section extraction support
- **jamf_docs_get_toc**: Get table of contents for product documentation
- Support for all major Jamf products:
  - Jamf Pro (Enterprise device management)
  - Jamf School (Education device management)
  - Jamf Connect (Identity and access management)
  - Jamf Protect (Endpoint security)
- 44 topic categories for intelligent search filtering
- Token-aware response management (Context7 style)
- Pagination support for large result sets
- Section extraction from articles
- Dual-layer caching (memory + file-based)
- Environment variable configuration support
- Both Markdown and JSON response formats
- Comprehensive error handling with specific error codes
- Unit and integration tests with Vitest

### Technical Details

- Built with TypeScript and the MCP TypeScript SDK
- Uses Zoomin API backend for documentation search
- HTML to Markdown conversion with Turndown
- Zod schema validation for all inputs
- Rate limiting to prevent API overload
