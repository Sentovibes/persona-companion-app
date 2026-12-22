package com.persona.companion.navigation

import com.persona.companion.ui.components.SectionScaffold

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.platform.LocalFocusManager
import androidx.navigation.NavController
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.navArgument
import com.persona.companion.ui.screens.CategoryScreen
import com.persona.companion.ui.screens.ClassroomAnswersScreen
import com.persona.companion.ui.screens.EnemyDetailScreen
import com.persona.companion.ui.screens.EnemyListScreen
import com.persona.companion.ui.screens.FavoritesScreen
import com.persona.companion.ui.screens.FusionScreen
import com.persona.companion.ui.screens.GameCalendarScreen
import com.persona.companion.ui.screens.GameSelectionScreen
import com.persona.companion.ui.screens.HomeScreen
import com.persona.companion.ui.screens.PersonaDetailScreen
import com.persona.companion.ui.screens.PersonaListScreen
import com.persona.companion.ui.screens.RecentlyViewedScreen
import com.persona.companion.ui.screens.RevivalScreen
import com.persona.companion.ui.screens.SettingsScreen
import com.persona.companion.ui.screens.SocialLinkDetailScreen
import com.persona.companion.ui.screens.SocialLinksScreen
import com.persona.companion.ui.screens.SkillListScreen
import com.persona.companion.ui.screens.ItemListScreen
import com.persona.companion.ui.screens.GuidesHubScreen
import com.persona.companion.ui.screens.QuestGuideScreen
import com.persona.companion.ui.screens.BossGuideScreen
import com.persona.companion.ui.screens.BossDetailScreen
import com.persona.companion.ui.screens.DayByDayGuideScreen
import com.persona.companion.ui.screens.NewsUpdatesScreen
import com.persona.companion.ui.screens.NegotiationGuideScreen
import com.persona.companion.ui.screens.GlobalSearchScreen
import com.persona.companion.ui.screens.PuzzleScreen
import com.persona.companion.ui.screens.DungeonScreen

// ---------------------------------------------------------------------------
// Route definitions
// ---------------------------------------------------------------------------

/** Optional search text for a list route. */
private fun searchPart(q: String?) = q?.takeIf { it.isNotBlank() }?.let { "?q=" + android.net.Uri.encode(it) }.orEmpty()
private val SEARCH_ARG = navArgument("q") { type = NavType.StringType; nullable = true; defaultValue = null }

sealed class Screen(val route: String) {

    object Home : Screen("home")
    
    object Settings : Screen("settings")
    
    object Favorites : Screen("favorites")
    
    object RecentlyViewed : Screen("recently_viewed")

    object Search : Screen("search")

    object Puzzle : Screen("puzzle")

    object Revival : Screen("persona_4_revival")

    object GameSelection : Screen("game_selection/{seriesId}") {
        fun createRoute(seriesId: String) = "game_selection/$seriesId"
    }

    object Category : Screen("category/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "category/$seriesId/$gameId"
    }

    object PersonaList : Screen("persona_list/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "persona_list/$seriesId/$gameId"
    }

    object PersonaDetail : Screen("persona_detail/{seriesId}/{gameId}/{personaName}") {
        fun createRoute(seriesId: String, gameId: String, personaName: String): String {
            val safeName = java.net.URLEncoder.encode(personaName, "UTF-8")
            return "persona_detail/$seriesId/$gameId/$safeName"
        }
    }
    
    object Fusion : Screen("fusion/{seriesId}/{gameId}?targetPersona={targetPersona}&skill={skill}") {
        fun createRoute(seriesId: String, gameId: String, targetPersona: String? = null, skill: String? = null): String {
            val query = listOfNotNull(
                targetPersona?.takeIf { it.isNotBlank() }?.let { "targetPersona=" + java.net.URLEncoder.encode(it, "UTF-8") },
                skill?.takeIf { it.isNotBlank() }?.let { "skill=" + java.net.URLEncoder.encode(it, "UTF-8") }
            )
            return "fusion/$seriesId/$gameId" + if (query.isEmpty()) "" else query.joinToString("&", prefix = "?")
        }
    }
    
    object EnemyList : Screen("enemy_list/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "enemy_list/$seriesId/$gameId"
    }
    
    object EnemyScan : Screen("enemy_scan/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "enemy_scan/$seriesId/$gameId"
    }

    object EnemyDetail : Screen("enemy_detail/{seriesId}/{gameId}/{enemyName}/{enemyArea}") {
        fun createRoute(seriesId: String, gameId: String, name: String, area: String): String {
            val safeName = java.net.URLEncoder.encode(name, "UTF-8")
            val safeArea = java.net.URLEncoder.encode(area, "UTF-8")
            return "enemy_detail/$seriesId/$gameId/$safeName/$safeArea"
        }
    }
    
    object SocialLinks : Screen("social_links/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "social_links/$seriesId/$gameId"
    }
    
    object SocialLinkDetail : Screen("social_link_detail/{seriesId}/{gameId}/{arcana}") {
        fun createRoute(seriesId: String, gameId: String, arcana: String): String {
            val safeArcana = java.net.URLEncoder.encode(arcana, "UTF-8")
            return "social_link_detail/$seriesId/$gameId/$safeArcana"
        }
    }
    
    object ClassroomAnswers : Screen("classroom_answers/{seriesId}/{gameId}?q={q}") {
        /** [q] opens the list with that search. */
        fun createRoute(seriesId: String, gameId: String, q: String? = null) = "classroom_answers/$seriesId/$gameId" + searchPart(q)
    }

    object SkillList : Screen("skill_list/{seriesId}/{gameId}?q={q}") {
        /** [q] opens the list with that search. */
        fun createRoute(seriesId: String, gameId: String, q: String? = null) = "skill_list/$seriesId/$gameId" + searchPart(q)
    }

    object ItemList : Screen("item_list/{seriesId}/{gameId}?q={q}") {
        /** [q] opens the list with that search. */
        fun createRoute(seriesId: String, gameId: String, q: String? = null) = "item_list/$seriesId/$gameId" + searchPart(q)
    }

    object RequestList : Screen("request_list/{seriesId}/{gameId}?q={q}") {
        /** [q] opens the list with that search. */
        fun createRoute(seriesId: String, gameId: String, q: String? = null) = "request_list/$seriesId/$gameId" + searchPart(q)
    }

    object GuidesHub : Screen("guides_hub/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "guides_hub/$seriesId/$gameId"
    }

    object QuestGuide : Screen("quest_guide/{seriesId}/{gameId}/{giver}?q={q}") {
        fun createRoute(seriesId: String, gameId: String, giver: String, q: String? = null): String {
            val safeGiver = java.net.URLEncoder.encode(giver, "UTF-8")
            return "quest_guide/$seriesId/$gameId/$safeGiver" + searchPart(q)
        }
    }

    object BossGuide : Screen("boss_guide/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "boss_guide/$seriesId/$gameId"
    }

    object Dungeons : Screen("dungeons/{seriesId}/{gameId}?dungeon={dungeon}") {
        /** [dungeon] opens that guide straight away. */
        fun createRoute(seriesId: String, gameId: String, dungeon: String? = null) =
            "dungeons/$seriesId/$gameId" + dungeon?.let { "?dungeon=${android.net.Uri.encode(it)}" }.orEmpty()
    }

    object BossDetail : Screen("boss_detail/{seriesId}/{gameId}/{bossName}") {
        fun createRoute(seriesId: String, gameId: String, bossName: String): String {
            val safeName = java.net.URLEncoder.encode(bossName, "UTF-8")
            return "boss_detail/$seriesId/$gameId/$safeName"
        }
    }

    object DayGuide : Screen("day_guide/{seriesId}/{gameId}?date={date}") {
        fun createRoute(seriesId: String, gameId: String, date: String? = null) =
            "day_guide/$seriesId/$gameId" + (date?.let { "?date=" + java.net.URLEncoder.encode(it, "UTF-8") } ?: "")
    }

    object Party : Screen("party/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "party/$seriesId/$gameId"
    }

    object GameCalendar : Screen("calendar/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "calendar/$seriesId/$gameId"
    }

    object RoutePlanner : Screen("route_planner/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "route_planner/$seriesId/$gameId"
    }

    object NewsUpdates : Screen("news_updates/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "news_updates/$seriesId/$gameId"
    }

    object NegotiationGuide : Screen("negotiation_guide/{seriesId}/{gameId}") {
        fun createRoute(seriesId: String, gameId: String) = "negotiation_guide/$seriesId/$gameId"
    }
}

// ---------------------------------------------------------------------------
// NavHost
// ---------------------------------------------------------------------------

@Composable
fun NavGraph(navController: NavHostController) {
    val focusManager = LocalFocusManager.current
    DisposableEffect(navController) {
        val listener = NavController.OnDestinationChangedListener { _, _, _ ->
            focusManager.clearFocus(force = true)
        }
        navController.addOnDestinationChangedListener(listener)
        onDispose {
            navController.removeOnDestinationChangedListener(listener)
        }
    }

    NavHost(
        navController = navController,
        startDestination = Screen.Home.route,
        enterTransition = { androidx.compose.animation.EnterTransition.None },
        exitTransition = { androidx.compose.animation.ExitTransition.None },
        popEnterTransition = { androidx.compose.animation.EnterTransition.None },
        popExitTransition = { androidx.compose.animation.ExitTransition.None }
    ) {

        composable(Screen.Home.route) {
            HomeScreen(navController)
        }
        
        composable(Screen.Settings.route) {
            SettingsScreen(navController)
        }
        
        composable(Screen.Favorites.route) {
            FavoritesScreen(navController)
        }
        
        composable(Screen.RecentlyViewed.route) {
            RecentlyViewedScreen(navController)
        }

        composable(Screen.Puzzle.route) {
            PuzzleScreen(
                onOpenRecipes = { seriesId, gameId, name -> navController.navigate(Screen.Fusion.createRoute(seriesId, gameId, targetPersona = name)) },
                onBack = { navController.popBackStack() }
            )
        }

        composable(Screen.Search.route) {
            GlobalSearchScreen(navController)
        }

        composable(Screen.Revival.route) {
            RevivalScreen(onBack = { navController.popBackStack() })
        }

        composable(
            route = Screen.GameSelection.route,
            arguments = listOf(navArgument("seriesId") { type = NavType.StringType })
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            GameSelectionScreen(navController, seriesId)
        }

        composable(
            route = Screen.Category.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            CategoryScreen(navController, seriesId, gameId)
        }

        composable(
            route = Screen.PersonaList.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.PERSONAS, GameSections.PERSONAS) {
                PersonaListScreen(navController, seriesId, gameId)
            }
        }

        composable(
            route = Screen.PersonaDetail.route,
            arguments = listOf(
                navArgument("seriesId")    { type = NavType.StringType },
                navArgument("gameId")      { type = NavType.StringType },
                navArgument("personaName") { type = NavType.StringType }
            )
        ) { back ->
            val seriesId    = back.arguments?.getString("seriesId")    ?: return@composable
            val gameId      = back.arguments?.getString("gameId")      ?: return@composable
            val personaNameRaw = back.arguments?.getString("personaName") ?: return@composable
            val personaName = java.net.URLDecoder.decode(personaNameRaw, "UTF-8")
            PersonaDetailScreen(navController, seriesId, gameId, personaName)
        }
        
        composable(
            route = Screen.Fusion.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                navArgument("targetPersona") {
                    type = NavType.StringType
                    nullable = true
                    defaultValue = null
                },
                navArgument("skill") {
                    type = NavType.StringType
                    nullable = true
                    defaultValue = null
                }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            val targetPersonaRaw = back.arguments?.getString("targetPersona")
            val targetPersona = targetPersonaRaw?.let { java.net.URLDecoder.decode(it, "UTF-8") }
            val skill = back.arguments?.getString("skill")?.let { java.net.URLDecoder.decode(it, "UTF-8") }
            
            // Get the data path for this game
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            val dataPath = game?.dataPath ?: return@composable
            
            SectionScaffold(navController, seriesId, gameId, GameSection.PERSONAS, GameSections.FUSION) {
                FusionScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    dataPath = dataPath,
                    initialPersonaName = targetPersona,
                    initialSkill = skill,
                    onBack = { navController.popBackStack() },
                    onPersonaClick = { name ->
                        navController.navigate(Screen.PersonaDetail.createRoute(seriesId, gameId, name))
                    }
                )
            }
        }
        
        composable(
            route = Screen.EnemyList.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            
            // A TV can't be pointed at itself
            val context = androidx.compose.ui.platform.LocalContext.current
            val scans = androidx.compose.runtime.remember { !com.persona.companion.utils.DeviceUtils.isTV(context) }
            
            SectionScaffold(navController, seriesId, gameId, GameSection.BATTLE, GameSections.ENEMIES) {
                EnemyListScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    gameTitle = game?.title ?: "",
                    enemyPath = game?.enemyPath,
                    aigisEnemyPath = game?.aigisEnemyPath,
                    onBack = { navController.popBackStack() },
                    onEnemyClick = { enemy ->
                        navController.navigate(Screen.EnemyDetail.createRoute(seriesId, gameId, enemy.name, enemy.area))
                    },
                    onScan = if (scans) ({ navController.navigate(Screen.EnemyScan.createRoute(seriesId, gameId)) }) else null
                )
            }
        }

        composable(
            route = Screen.EnemyScan.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            com.persona.companion.ui.screens.EnemyScanScreen(
                seriesId = seriesId,
                gameId = gameId,
                enemyPath = game?.enemyPath,
                aigisEnemyPath = game?.aigisEnemyPath,
                onBack = { navController.popBackStack() },
                onEnemyClick = { enemy -> navController.navigate(Screen.EnemyDetail.createRoute(seriesId, gameId, enemy.name, enemy.area)) }
            )
        }

        composable(
            route = Screen.EnemyDetail.route,
            arguments = listOf(
                navArgument("seriesId")  { type = NavType.StringType },
                navArgument("gameId")    { type = NavType.StringType },
                navArgument("enemyName") { type = NavType.StringType },
                navArgument("enemyArea") { type = NavType.StringType }
            )
        ) { back ->
            val seriesId    = back.arguments?.getString("seriesId")  ?: return@composable
            val gameId      = back.arguments?.getString("gameId")    ?: return@composable
            val enemyNameRaw = back.arguments?.getString("enemyName") ?: return@composable
            val enemyAreaRaw = back.arguments?.getString("enemyArea") ?: return@composable
            
            val enemyName = java.net.URLDecoder.decode(enemyNameRaw, "UTF-8")
            val enemyArea = java.net.URLDecoder.decode(enemyAreaRaw, "UTF-8")

            EnemyDetailScreen(
                seriesId = seriesId,
                gameId = gameId,
                enemyName = enemyName,
                enemyArea = enemyArea,
                onBack = { navController.popBackStack() }
            )
        }
        
        composable(
            route = Screen.SocialLinks.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            
            SectionScaffold(navController, seriesId, gameId, GameSection.TODAY, GameSections.LINKS) {
                SocialLinksScreen(
                    gameId = gameId,
                    gameName = game?.title ?: "",
                    onBack = { navController.popBackStack() },
                    onSocialLinkClick = { arcana ->
                        navController.navigate(Screen.SocialLinkDetail.createRoute(seriesId, gameId, arcana))
                    }
                )
            }
        }
        
        composable(
            route = Screen.SocialLinkDetail.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                navArgument("arcana")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            val arcanaRaw = back.arguments?.getString("arcana")   ?: return@composable
            val arcana = java.net.URLDecoder.decode(arcanaRaw, "UTF-8")
            
            SocialLinkDetailScreen(
                gameId = gameId,
                arcana = arcana,
                onBack = { navController.popBackStack() }
            )
        }
        
        composable(
            route = Screen.ClassroomAnswers.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                SEARCH_ARG
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            
            SectionScaffold(navController, seriesId, gameId, GameSection.TODAY, GameSections.CLASSROOM) {
                ClassroomAnswersScreen(
                    gameId = gameId,
                    gameName = game?.title ?: "",
                    initialSearch = back.arguments?.getString("q"),
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.SkillList.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                SEARCH_ARG
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            
            SectionScaffold(navController, seriesId, gameId, GameSection.PERSONAS, GameSections.SKILLS) {
                SkillListScreen(
                    gameId = gameId,
                    gameName = game?.title ?: "",
                    skillPath = game?.skillPath,
                    personaPath = game?.dataPath,
                    itemPath = game?.itemPath,
                    initialSearch = back.arguments?.getString("q"),
                    onBack = { navController.popBackStack() },
                    onPersonaClick = { personaName ->
                        navController.navigate(Screen.PersonaDetail.createRoute(seriesId, gameId, personaName))
                    },
                    onFindRoute = { skillName ->
                        navController.navigate(Screen.Fusion.createRoute(seriesId, gameId, skill = skillName))
                    }
                )
            }
        }

        composable(
            route = Screen.ItemList.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                SEARCH_ARG
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            
            SectionScaffold(navController, seriesId, gameId, GameSection.ITEMS, GameSections.ITEMS) {
                ItemListScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    initialSearch = back.arguments?.getString("q"),
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.RequestList.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                SEARCH_ARG
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")   ?: return@composable
            
            val game = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)
            
            SectionScaffold(navController, seriesId, gameId, GameSection.REQUESTS, GameSections.REQUEST_LIST) {
                com.persona.companion.ui.screens.RequestListScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    gameTitle = game?.title ?: "",
                    requestPath = game?.requestPath,
                    aigisRequestPath = game?.aigisRequestPath,
                    initialSearch = back.arguments?.getString("q"),
                    onBack = { navController.popBackStack() },
                    onEnemyClick = { enemyName ->
                        navController.navigate(Screen.EnemyDetail.createRoute(seriesId, gameId, enemyName, "Unknown"))
                    }
                )
            }
        }

        composable(
            route = Screen.GuidesHub.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            GuidesHubScreen(
                seriesId = seriesId,
                gameId = gameId,
                onBack = { navController.popBackStack() },
                onNavigateToQuestGuide = { giver ->
                    navController.navigate(Screen.QuestGuide.createRoute(seriesId, gameId, giver))
                },
                onNavigateToBossGuide = {
                    navController.navigate(Screen.BossGuide.createRoute(seriesId, gameId))
                },
                onNavigateToDayGuide = {
                    navController.navigate(Screen.DayGuide.createRoute(seriesId, gameId))
                },
                onNavigateToNegotiationGuide = {
                    navController.navigate(Screen.NegotiationGuide.createRoute(seriesId, gameId))
                }
            )
        }

        composable(
            route = Screen.Party.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.PERSONAS, GameSections.PARTY) {
                com.persona.companion.ui.screens.PartyScreen(seriesId, gameId, onBack = { navController.popBackStack() })
            }
        }

        composable(
            route = Screen.GameCalendar.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.TODAY, GameSections.CALENDAR) {
                GameCalendarScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    onOpenDay = { date -> navController.navigate(Screen.DayGuide.createRoute(seriesId, gameId, date)) },
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.RoutePlanner.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.TODAY, GameSections.ROUTE) {
                com.persona.companion.ui.screens.RouteScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    onOpenDay = { date -> navController.navigate(Screen.DayGuide.createRoute(seriesId, gameId, date)) },
                    onOpenLink = { arcana -> navController.navigate(Screen.SocialLinkDetail.createRoute(seriesId, gameId, arcana)) },
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.DayGuide.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                navArgument("date") { type = NavType.StringType; nullable = true; defaultValue = null }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            val date = back.arguments?.getString("date")?.let { java.net.URLDecoder.decode(it, "UTF-8") }
            SectionScaffold(navController, seriesId, gameId, GameSection.TODAY, GameSections.TODAY) {
                DayByDayGuideScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    initialDate = date,
                    onOpenClassroom = {
                        navController.navigate(Screen.ClassroomAnswers.createRoute(seriesId, gameId))
                    },
                    onOpenRequests = {
                        navController.navigate(Screen.RequestList.createRoute(seriesId, gameId))
                    },
                    onOpenLink = { arcana ->
                        navController.navigate(Screen.SocialLinkDetail.createRoute(seriesId, gameId, arcana))
                    },
                    onOpenRoute = { navController.navigate(Screen.RoutePlanner.createRoute(seriesId, gameId)) },
                    onOpenDungeon = { navController.navigate(Screen.Dungeons.createRoute(seriesId, gameId, it)) },
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.QuestGuide.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                navArgument("giver")    { type = NavType.StringType },
                SEARCH_ARG
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            val giverRaw = back.arguments?.getString("giver")     ?: return@composable
            val giver    = java.net.URLDecoder.decode(giverRaw, "UTF-8")
            SectionScaffold(navController, seriesId, gameId, GameSection.REQUESTS, GameSections.questKey(giver)) {
                QuestGuideScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    giver = giver,
                    initialSearch = back.arguments?.getString("q"),
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.BossGuide.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.BATTLE, GameSections.BOSSES) {
                BossGuideScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    onBack = { navController.popBackStack() },
                    onBossClick = { bossName ->
                        navController.navigate(Screen.BossDetail.createRoute(seriesId, gameId, bossName))
                    }
                )
            }
        }

        composable(
            route = Screen.Dungeons.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                navArgument("dungeon")  { type = NavType.StringType; nullable = true; defaultValue = null }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.BATTLE, GameSections.DUNGEONS) {
                DungeonScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    initialDungeon = back.arguments?.getString("dungeon"),
                    onEnemyClick = { navController.navigate(Screen.EnemyDetail.createRoute(seriesId, gameId, it.name, it.area)) },
                    onPersonaClick = { navController.navigate(Screen.PersonaDetail.createRoute(seriesId, gameId, it)) },
                    onBack = { navController.popBackStack() }
                )
            }
        }

        composable(
            route = Screen.BossDetail.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType },
                navArgument("bossName") { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            val bossNameRaw = back.arguments?.getString("bossName") ?: return@composable
            val bossName = java.net.URLDecoder.decode(bossNameRaw, "UTF-8")
            BossDetailScreen(
                seriesId = seriesId,
                gameId = gameId,
                bossName = bossName,
                onBack = { navController.popBackStack() },
                onPersonaClick = { name ->
                    navController.navigate(Screen.PersonaDetail.createRoute(seriesId, gameId, name))
                }
            )
        }

        composable(
            route = Screen.NewsUpdates.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            NewsUpdatesScreen(
                seriesId = seriesId,
                gameId = gameId,
                onBack = { navController.popBackStack() }
            )
        }

        composable(
            route = Screen.NegotiationGuide.route,
            arguments = listOf(
                navArgument("seriesId") { type = NavType.StringType },
                navArgument("gameId")   { type = NavType.StringType }
            )
        ) { back ->
            val seriesId = back.arguments?.getString("seriesId") ?: return@composable
            val gameId   = back.arguments?.getString("gameId")    ?: return@composable
            SectionScaffold(navController, seriesId, gameId, GameSection.BATTLE, GameSections.NEGOTIATION) {
                NegotiationGuideScreen(
                    seriesId = seriesId,
                    gameId = gameId,
                    onBack = { navController.popBackStack() }
                )
            }
        }
    }
}
