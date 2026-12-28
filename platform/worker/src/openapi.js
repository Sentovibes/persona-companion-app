import { VALID_GAMES } from '../../core/src/constants.js';

export function buildOpenApiSpec(origin = 'https://persona-companion-api.sentovibes.workers.dev') {
  const gameParam = {
    name: 'game',
    in: 'path',
    required: true,
    schema: { type: 'string', enum: VALID_GAMES },
    description: 'Persona game ID'
  };

  return {
    openapi: '3.1.0',
    info: {
      title: 'Persona Companion Open API',
      version: '1.6.0',
      description: 'Open, edge-cached Persona 3/4/5 Compendium, Fusion Calculator, Multi-Step Pathfinder, Skill Planner, Today Planner, and Day-by-Day Cloud Progress Vault for AI assistants (Gemini, ChatGPT) and the Web PWA.'
    },
    servers: [{ url: origin }],
    components: {
      securitySchemes: {
        VaultKey: {
          type: 'apiKey',
          in: 'header',
          name: 'x-vault-key',
          description: 'Optional Vault Sync Key (pc_...) for reading/saving day-by-day progress and date-based spoiler protection.'
        }
      }
    },
    paths: {
      '/api/v1/{game}/search': {
        get: {
          operationId: 'searchGameData',
          summary: 'Search Personas, Enemies, Skills, Items, Links, Requests, and Dungeons',
          parameters: [
            gameParam,
            { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string', enum: ['all', 'personas', 'enemies', 'skills', 'items', 'links', 'requests', 'dungeons'] } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } }
          ],
          responses: { '200': { description: 'Compact search results' } }
        }
      },
      '/api/v1/{game}/personas/{name}': {
        get: {
          operationId: 'getPersona',
          summary: 'Get Persona stats, affinities, inheritance rules, and skills',
          parameters: [
            gameParam,
            { name: 'name', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'aigis', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Persona details' } }
        }
      },
      '/api/v1/{game}/fuse': {
        get: {
          operationId: 'fusePersonas',
          summary: 'Forward fusion (ingredients=A,B) or cheapest reverse recipes (target=Name)',
          parameters: [
            gameParam,
            { name: 'ingredients', in: 'query', schema: { type: 'string' }, description: 'Comma-separated Persona names for forward fusion' },
            { name: 'target', in: 'query', schema: { type: 'string' }, description: 'Target Persona name for reverse recipes' },
            { name: 'ownedOnly', in: 'query', schema: { type: 'boolean' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 8 } }
          ],
          responses: { '200': { description: 'Fusion result or recipes' } }
        }
      },
      '/api/v1/{game}/skill-plan': {
        get: {
          operationId: 'planSkillRoute',
          summary: 'Find multi-step fusion routes for up to 4 skills on a target Persona',
          parameters: [
            gameParam,
            { name: 'target', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'skills', in: 'query', required: true, schema: { type: 'string' }, description: 'Comma-separated skill names (max 4)' },
            { name: 'playerLevel', in: 'query', schema: { type: 'integer' } },
            { name: 'includeDlc', in: 'query', schema: { type: 'boolean' } },
            { name: 'allowAlarm', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Globally optimized hybrid fusion + skill-card plans and fusion routes' } }
        }
      },
      '/api/v1/{game}/enemies/{name}': {
        get: {
          operationId: 'getEnemyOrBoss',
          summary: 'Look up enemy weaknesses, drops, and boss strategy (spoiler-aware)',
          parameters: [
            gameParam,
            { name: 'name', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'area', in: 'query', schema: { type: 'string' }, description: 'Picks one of several enemies with the same name (the answer lists them in otherMatches)' },
            { name: 'aigis', in: 'query', schema: { type: 'boolean' }, description: 'Use P3R Episode Aigis enemy table' },
            { name: 'revealSpoilers', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Enemy or boss guide' } }
        }
      },
      '/api/v1/{game}/links/{arcana}': {
        get: {
          operationId: 'getSocialLink',
          summary: 'Get Social Link / Confidant dialogue answers, schedule and the social stats each rank needs',
          parameters: [
            gameParam,
            { name: 'arcana', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'rank', in: 'query', schema: { type: 'integer' } },
            { name: 'femc', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Social Link guide' } }
        }
      },
      '/api/v1/{game}/guide': {
        get: {
          operationId: 'getDungeonOrEnding',
          summary: 'Dungeon walkthroughs area by area (Palaces, TV world, Tartarus) and how to get each ending',
          parameters: [
            gameParam,
            { name: 'topic', in: 'query', required: true, schema: { type: 'string', enum: ['dungeon', 'ending'] } },
            { name: 'name', in: 'query', schema: { type: 'string' }, description: 'Dungeon or ending name. Leave out to list them all' },
            { name: 'area', in: 'query', schema: { type: 'string' }, description: 'Dungeons only: an area title from the overview, a floor such as 47F, or next' },
            { name: 'revealSpoilers', in: 'query', schema: { type: 'boolean' }, description: 'Only when the player asks for later dungeons or the exact ending choices' }
          ],
          responses: { '200': { description: 'Dungeon or ending guide' } }
        }
      },
      '/api/v1/{game}/classroom': {
        get: {
          operationId: 'getClassroomAnswer',
          summary: 'Get classroom, exam, and P5 crossword answers by date or keyword',
          parameters: [
            gameParam,
            { name: 'date', in: 'query', schema: { type: 'string' } },
            { name: 'q', in: 'query', schema: { type: 'string' } }
          ],
          responses: { '200': { description: 'Classroom and crossword answers' } }
        }
      },
      '/api/v1/{game}/items': {
        get: {
          operationId: 'getShopOrItem',
          summary: 'Look up items, skill card sources, shops (Mayoido, Daidara, Untouchable), and material uses',
          parameters: [
            gameParam,
            { name: 'q', in: 'query', schema: { type: 'string' } },
            { name: 'shop', in: 'query', schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'aigis', in: 'query', schema: { type: 'boolean' }, description: 'Use P3R Episode Aigis item table' }
          ],
          responses: { '200': { description: 'Items or shop guide' } }
        }
      },
      '/api/v1/{game}/today': {
        get: {
          operationId: 'getTodayPlan',
          summary: 'Get full daily briefing (classroom, crossword, day guide, deadlines) for an in-game date',
          security: [{ VaultKey: [] }, {}],
          parameters: [
            gameParam,
            { name: 'date', in: 'query', schema: { type: 'string' }, description: 'M/D format (e.g. 6/14); defaults to saved Vault date' }
          ],
          responses: { '200': { description: 'Today planner briefing' } }
        }
      },
      '/api/v1/vault': {
        post: {
          operationId: 'createVault',
          summary: 'Create a new Cloud Progress Vault and receive a private pc_... Sync Key',
          requestBody: {
            content: {
              'application/json': {
                schema: { type: 'object', properties: { backup: { type: 'object', description: 'Optional Android/Web BackupPayload JSON to seed the vault' } } }
              }
            }
          },
          responses: { '201': { description: 'Created vault with syncKey' } }
        },
        delete: {
          operationId: 'deleteVault',
          summary: 'Permanently delete the vault the Sync Key opens, with all saved progress and bot links',
          security: [{ VaultKey: [] }],
          responses: { '200': { description: 'Vault deleted' }, '401': { description: 'Missing or unknown Sync Key' } }
        }
      },
      '/api/v1/vault/progress': {
        get: {
          operationId: 'getProgress',
          summary: 'Read saved playthrough progress from the Vault',
          security: [{ VaultKey: [] }],
          parameters: [{ name: 'game', in: 'query', schema: { type: 'string', enum: VALID_GAMES } }],
          responses: { '200': { description: 'Progress summary' } }
        },
        patch: {
          operationId: 'updateProgress',
          summary: 'Save day-by-day progress (advance date, rank up links, set social stats, register Personas, complete requests and dungeon areas)',
          security: [{ VaultKey: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['game'],
                  properties: {
                    game: { type: 'string', enum: VALID_GAMES },
                    currentDay: { type: 'string' },
                    completeDay: { type: 'boolean' },
                    advanceDay: { type: 'boolean' },
                    setLinkRanks: { type: 'object', additionalProperties: { type: 'integer' } },
                    setStats: { type: 'object', additionalProperties: { type: 'integer' }, description: 'Social stat levels, e.g. {"Charm": 4}. P3 goes to 6, P4 and P5 to 5' },
                    addOwnedPersonas: { type: 'array', items: { type: 'string' } },
                    completeRequests: { type: 'array', items: { type: 'string' } },
                    completeDungeonAreas: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } }, description: 'Dungeon name to the areas finished, or ["all"]' }
                  }
                }
              }
            }
          },
          responses: { '200': { description: 'Updated progress' } }
        }
      },
      '/api/v1/{game}/fusion-path': {
        get: {
          operationId: 'findFusionPath',
          summary: 'Find cheapest 1-to-4-step fusion chain turning one Persona into another (respects DLC filter, level cap & owned Personas)',
          parameters: [
            gameParam,
            { name: 'from', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'to', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'maxSteps', in: 'query', schema: { type: 'integer', default: 4 } },
            { name: 'includeDlc', in: 'query', schema: { type: 'boolean' } },
            { name: 'ownedOnly', in: 'query', schema: { type: 'boolean' } },
            { name: 'playerLevel', in: 'query', schema: { type: 'integer' } }
          ],
          responses: { '200': { description: 'Cheapest multi-step fusion paths' } }
        }
      },
      '/api/v1/{game}/skills/{name}': {
        get: {
          operationId: 'getSkill',
          summary: 'Get skill cost, power, effect, all Persona learners (with level), and Skill Card sources',
          parameters: [gameParam, { name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Skill details and learners' } }
        }
      },
      '/api/v1/{game}/requests': {
        get: {
          operationId: 'getRequests',
          summary: 'Search Velvet Room Requests & Side Quests with date and pendingOnly Vault filtering',
          parameters: [
            gameParam,
            { name: 'q', in: 'query', schema: { type: 'string' } },
            { name: 'date', in: 'query', schema: { type: 'string' } },
            { name: 'pendingOnly', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Requests list' } }
        }
      },
      '/api/v1/{game}/negotiation': {
        get: {
          operationId: 'getNegotiation',
          summary: 'Get Shadow Negotiation personality matrix, Sun Confidant perks, or Shuffle Time rules',
          parameters: [gameParam, { name: 'q', in: 'query', schema: { type: 'string' } }],
          responses: { '200': { description: 'Negotiation guide' } }
        }
      },
      '/api/v1/{game}/recommend': {
        get: {
          operationId: 'recommendPersonas',
          summary: 'Tactical Persona Finder & Boss Counter Engine (filter by immunities, skills, level cap, or counterEnemy)',
          parameters: [
            gameParam,
            { name: 'counterEnemy', in: 'query', schema: { type: 'string' } },
            { name: 'area', in: 'query', schema: { type: 'string' }, description: 'Picks one of several enemies with the counterEnemy name' },
            { name: 'nullOrBetter', in: 'query', schema: { type: 'string' }, description: 'Comma-separated elements to Null/Repel/Drain' },
            { name: 'resists', in: 'query', schema: { type: 'string' } },
            { name: 'notWeakTo', in: 'query', schema: { type: 'string' } },
            { name: 'hasElement', in: 'query', schema: { type: 'string' } },
            { name: 'hasSkill', in: 'query', schema: { type: 'string' } },
            { name: 'maxLevel', in: 'query', schema: { type: 'integer' } },
            { name: 'includeDlc', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Ranked Persona recommendations' } }
        }
      },
      '/api/v1/{game}/boss-prep/{name}': {
        get: {
          operationId: 'prepareForBoss',
          summary: 'Boss helper: weaknesses, suggested party, strategy, your counter Personas, what to fuse next and a checklist',
          parameters: [
            gameParam,
            { name: 'name', in: 'path', required: true, schema: { type: 'string' }, description: 'Boss name' },
            { name: 'area', in: 'query', schema: { type: 'string' }, description: 'Picks one of several enemies with the same name' },
            { name: 'playerLevel', in: 'query', schema: { type: 'integer' } },
            { name: 'includeDlc', in: 'query', schema: { type: 'boolean' } },
            { name: 'revealSpoilers', in: 'query', schema: { type: 'boolean' } }
          ],
          responses: { '200': { description: 'Boss preparation plan' } }
        }
      },
      '/api/v1/p3r/weapon-fusion': {
        get: {
          operationId: 'getWeaponFusion',
          summary: 'Look up P3R & Episode Aigis Mayoido Antiques Nihil weapon/gear fusion recipes and Persona Heart Item links',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string' } },
            { name: 'aigis', in: 'query', schema: { type: 'boolean' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } }
          ],
          responses: { '200': { description: 'Weapon fusion recipes with Heart Item sources' } }
        }
      },
      '/api/v1/vault/rotate-key': {
        post: {
          operationId: 'rotateSyncKey',
          summary: 'Revoke a leaked pc_... Sync Key and mint a replacement while preserving all saved progress',
          security: [{ VaultKey: [] }],
          responses: { '200': { description: 'Rotated syncKey' } }
        }
      },
      '/api/v1/vault/backup': {
        get: {
          operationId: 'exportBackup',
          summary: 'Export full Android/Web-compatible BackupPayload JSON',
          security: [{ VaultKey: [] }],
          responses: { '200': { description: 'Full BackupPayload JSON' } }
        },
        post: {
          operationId: 'importBackup',
          summary: 'Merge-import an Android/Web BackupPayload JSON. Adds progress, and takes out what the backup lists in "removed"',
          security: [{ VaultKey: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { '200': { description: 'Merged backup confirmation' } }
        }
      }
    }
  };
}
