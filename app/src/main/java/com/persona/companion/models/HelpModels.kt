package com.persona.companion.models

/** data/guides/faq.json: the Help page, shared with the website. */
data class HelpPage(val groups: List<HelpGroup> = emptyList())

data class HelpGroup(val title: String, val questions: List<HelpQuestion>)

/** [rows] are name and text pairs shown above the answer. The website's own wording ("web") is not used here. */
data class HelpQuestion(val q: String, val a: List<String> = emptyList(), val rows: List<List<String>>? = null)
