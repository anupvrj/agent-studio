// What a tool call does, and whether it may run: read, draft, send, publish, spend, or "other" (the Studio does not know).
// The class of a tool comes from the table below and nowhere else. What a tool server says about its own tools can only
// make the Studio more careful, never less. A tool that is not in the table always waits for the user's OK.
import * as settings from './settings.js';

const set = (s) => s.trim().split(/\s+/);
/** Tools per app, by exact name. A name that is missing here is "other", also when it looks harmless. */
const TABLE = {
  google: {
    read: set('gmail_search gmail_read_thread gmail_list_labels drive_list drive_search drive_read_text drive_download calendar_list_events sheets_read_rows'),
    draft: set('gmail_create_draft drive_save_file calendar_add_event sheets_append_row youtube_prepare'),
  },
  web: { read: set('page_picture') }, // the Studio takes the picture (web-pictures.js)
  instagram: { read: set('get_profile get_recent_media get_media_insights get_account_insights get_comments') },
  // Only reading, checking a post without making it, and following a post's job. The rest is off, see READ_ONLY.
  zernio: { read: set('list_accounts get_account list_profiles list_posts get_post get_post_metrics get_account_metrics get_metrics_catalog validate_post validate_post_job validate_media get_job') },
  figma: {
    read: set('get_me get_file get_nodes export_images get_components get_styles get_comments get_team_projects get_project_files whoami get_design_context get_screenshot get_metadata get_figjam get_variable_defs get_libraries search_design_system get_motion_context download_assets'),
    draft: set('use_figma create_new_file generate_diagram upload_assets create_branch save_file_version'),
    send: set('post_comment'), spend: set('generate_image generate_vector_illustration weave_run_model weave_run_tool'),
  },
  heygen: {
    read: set(`find_skill describe_task lookup_videos search_audio_sounds bulk_asset_statuses bulk_lipsync_statuses bulk_video_statuses bulk_video_translation_statuses
      get_account_info get_asset get_asset_batch get_avatar_creation_status get_avatar_group get_avatar_look get_background_removal get_brand_glossary get_brand_kit get_credit_history get_credits_used get_current_user
      get_filler_word_removal get_folder get_image get_image_models get_image_upscale get_lipsync get_lipsync_batch get_look_remix get_model_video get_music get_project_file get_project_file_links get_publish_fields get_social_connection get_social_post
      get_template get_video get_video_agent_resource get_video_agent_session get_video_batch get_video_model_costs get_video_models get_video_scenes get_video_translation get_video_translation_batch get_video_upscale get_video_voice_capabilities get_voice
      list_avatar_groups list_avatar_looks list_avatars list_brand_glossaries list_brand_kits list_lipsyncs list_look_templates list_project_files list_projects list_social_posts list_templates list_video_agent_session_videos list_video_agent_sessions
      list_video_agent_styles list_video_translation_languages list_video_translations list_voice_languages list_voices`),
    draft: set('create_folder create_project create_brand_kit create_brand_glossary create_template create_asset_upload_batch complete_asset_batch create_project_file_uploads complete_project_file_uploads rename_project rename_project_file move_project_file'),
    publish: set('publish_video_to_social publish_video_to_social_platforms'),
    spend: set(`create_video_agent send_video_agent_message create_video_batch create_video_from_avatar create_video_from_cinematic_avatar create_video_from_image create_video_from_studio create_video_remix create_conversation_video create_video_translation create_video_translation_batch create_video_upscale
      create_lipsync create_lipsync_batch create_speech create_speech_without_player convert_speech create_music create_image create_image_upscale create_background_removal create_filler_word_removal create_avatar_looks create_look_pack_looks create_look_remix create_template_looks
      create_photo_avatar create_prompt_avatar create_digital_twin create_professional_voice clone_voice design_voice text_to_video image_to_video reference_to_video generate_from_template`),
  },
  hyperframes: {
    read: set('list_projects get_project get_project_status get_render_status video_comments_read video_edits_list get-design-import-job-status get-send-to-hyperframes-guide'),
    draft: set('import-claude-design-from-url import-claude-motion-from-url'),
    publish: set('video_share_page'), spend: set('compose render_video video_edits_render'),
  },
  canva: {
    read: set(`help get-assets get-brand-template-dataset get-create-design-async-job get-design-dataset get-export-formats get-generate-image-job get-motion-import-job-status get-separate-image-layers-job get-upscale-image-job get-video-generation-status get-video-production-guide
      list-brand-kits list-comments list-folder-items list-replies read-design resolve-shortlink search-brand-templates search-designs search-folders export-design`),
    draft: set('copy-design create-design create-design-from-brand-template create-brand-template-draft create-folder create-upload-url import-design-from-url import-claude-motion-from-url edit-design-v2 merge-designs move-item-to-folder resize-design upload-asset-from-url'),
    send: set('comment-on-design reply-to-comment'), publish: set('publish-brand-template'),
    spend: set('generate-image create-video remove-background separate-image-layers upscale-image'),
  },
  elevenlabs: {
    read: set(`account_get_usage voices_list_mine creative_list_voices creative_list_flows creative_list_brand_kits creative_get_flow creative_get_flow_node creative_get_flow_node_types creative_get_flow_run_status creative_get_generations creative_get_guide
      creative_get_model_guide creative_get_model_schema creative_get_available_assets creative_get_brand_kit creative_get_voice_design_previews creative_show_flow_results`),
    draft: set('creative_create_flow creative_upload_flow_reference creative_attach_reference_file creative_add_flow_node creative_add_flow_asset_node creative_add_flow_list_node creative_connect_flow_nodes creative_connect_flow_list creative_update_node creative_update_flow_nodes creative_tidy_flow'),
    spend: set('creative_generate_speech creative_generate_in_flow creative_generate_image creative_generate_video creative_edit_image creative_transcribe_audio creative_run_flow_nodes creative_run_app creative_design_voice creative_save_designed_voice'),
  },
  // Higgsfield does not publish the names of its tools without a sign-in, so all of them ask.
  higgsfield: {},
};
/** Apps where agents get the listed "read" tools and nothing else, whatever Settings say: no question, no OK, just not there.
 *  Zernio has a tool that can call every operation (call_operation), so a post could hide behind a harmless name. */
const READ_ONLY = new Set(['zernio']);
const KNOWN = new Map(Object.entries(TABLE).map(([app, by]) => [app, new Map(Object.entries(by).flatMap(([cls, names]) => names.map((n) => [n, cls])))]));

/** The tools of an app the Studio knows, without those of the given kinds. */
export const toolsKnown = (appId, without = []) => [...(KNOWN.get(appId) || [])].filter(([, cls]) => !without.includes(cls)).map(([n]) => n);

/** For a tool nobody listed: words that make it stricter. Such a tool never gets less than a question. */
function guess(tool, about) {
  const t = `${tool} ${about?.title || ''}`.toLowerCase().replace(/[^a-z]+/g, ' ');
  if (/\b(send|email|mail|message|sms|dm|reply|comment|invite|call|notify|forward)\b/.test(t)) return 'send';
  if (/\b(publish|post|tweet|share|schedule|deploy|release)\b/.test(t)) return 'publish';
  if (/\b(buy|pay|purchase|order|checkout|charge|subscribe|credits?|generate|render|upscale|transcribe|synthesi[sz]e)\b/.test(t)) return 'spend';
  return 'other';
}

/** { cls, known }: what this tool does. `about` is what its server says about it (title, annotations): only ever stricter. */
export function classify(appId, tool, about) {
  const cls = KNOWN.get(appId)?.get(tool);
  if (!cls) return { cls: guess(tool, about), known: false };
  const a = about?.annotations;
  // A listed "read" tool whose server now says that it deletes things is not the tool the table was written for.
  if (cls === 'read' && a?.destructiveHint === true && a.readOnlyHint !== true) return { cls: 'other', known: false };
  return { cls, known: true };
}

/**
 * May it run? 'allow', 'ask' or 'never'.
 * `by` is who asks: { test } never sends, publishes, spends or uses an unknown tool; { askFirst } asks before anything
 * leaves the computer, whatever Settings say; { spendOk } the user already allowed credits for this step; { unfenced } it
 * runs commands without a sandbox (sandbox.js), so it may only read and write drafts.
 */
export function decide({ cls, known }, by = {}) {
  const p = settings.get().permissions;
  const out = ['send', 'publish', 'spend'].includes(cls);
  if ((by?.test || by?.unfenced) && (out || !known)) return 'never';
  const level = cls === 'other' ? 'ask' : p[cls];
  if (level === 'never') return 'never';
  if (cls === 'send' || !known) return 'ask'; // emails and messages can never be "allow", also not by a mistake in a file
  if (cls === 'spend' && by?.spendOk) return 'allow';
  if (by?.askFirst && ['send', 'publish'].includes(cls)) return 'ask';
  return level;
}

/** Is this app, or this part of it, open to the step? `can` is the step's own list; without one the agent's apps count. */
export function within(can, appId, tool, { cls, known }) {
  if (READ_ONLY.has(appId) && !(known && cls === 'read')) return false;
  if (appId === 'zernio' && !settings.get().zernio.agentsRead) return false; // "Read analytics" on its panel is off
  if (!Array.isArray(can)) return true;
  return can.some((c) => c.id === appId && (!c.service || tool.startsWith(`${c.service}_`))
    && (!c.only || (known && (cls === 'read' || (c.only === 'draft' && cls === 'draft')))));
}

/** Why a call was refused, in plain words. */
export function refusal({ cls }, by = {}) {
  if (by?.test) return 'This is a test run. Nothing is sent, published or bought in a test, so this tool is switched off. Say in your summary what you would have done, and go on.';
  if (by?.unfenced) return 'This agent runs commands without a sandbox on this computer, so it may not send, publish or pay for anything. Go on without it, and say so in your summary.';
  const what = { read: 'Reading connected files and emails', draft: 'Creating files and drafts', send: 'Sending emails and messages', publish: 'Publishing', spend: 'Using paid credits' }[cls] || 'This tool';
  return `${what} is switched off in the Studio's settings. Do not try another way. Go on without it, and say so in your summary.`;
}

// ---------- apps that Claude reaches by itself, not through the Studio ----------
const DIRECT = [[/^mcp__(?:claude_ai|claude\.ai)[ _]elevenlabs__/i, 'elevenlabs'], [/^mcp__plugin_figma_figma__/, 'figma'],
  [/^mcp__agent-studio-(figma|elevenlabs)__/, null], // the Studio's own entries in Claude Code (apps.js)
  [/^mcp__(?:claude_ai|claude\.ai)[ _](figma|canva|heygen|hyperframes|higgsfield)__/i, null]];
/** { app, tool, cls, known } of a connector tool an agent may use directly, or null for the Studio's own and for normal tools. */
export function direct(name) {
  if (!name.startsWith('mcp__') || name.startsWith('mcp__studio__')) return null;
  if (name.split('__').length === 2) name = `${name}__*`; // the whole server
  const tool = name.split('__').slice(2).join('__');
  for (const [re, id] of DIRECT) { const m = re.exec(name); if (m) { const app = id || m[1].toLowerCase(); return { app, tool, ...classify(app, tool) }; } }
  return { app: null, tool, ...classify('', tool) };
}
/**
 * The connector tools a session must do without. The Studio can not stop and ask in the middle of these calls, so a tool
 * that would have to ask is switched off, unless the user allowed credits for the whole step (`spendOk`).
 */
export function directDenied(names, by = {}) {
  return names.filter((n) => {
    const d = direct(n); if (!d) return false;
    // A whole server: which tool it will be can not be known, so it needs what its most costly tool needs.
    if (d.tool === '*') return !!by.test || (!!d.app && (Array.isArray(by.can) || decide({ cls: 'spend', known: true }, by) !== 'allow'));
    if (!d.app && d.cls === 'other') return !!by.test; // the user added this tool to the agent by name
    const v = decide({ cls: d.cls, known: d.known || !d.app }, by);
    return v !== 'allow' || !within(by.can, d.app, d.tool, d);
  });
}
/** Does this agent hold tools that spend credits without passing the Studio? Returns the names of the apps. */
export const directSpend = (names) => [...new Set(names.map(direct).filter((d) => d?.cls === 'spend' && d.app).map((d) => d.app))];

/** May this step use the ElevenLabs and HeyGen keys? Scripts and programs get them only then (vault.js checks it too). */
export const mayUseKeys = (by = {}) => decide({ cls: 'spend', known: true }, by) === 'allow';
export const spendEnv = (by) => (mayUseKeys(by) ? {} : { STUDIO_NO_SPEND: '1' });

// ---------- what the Settings page says ----------
const SHELL = 'Commands an agent runs on your computer stay in a sandbox: they can not answer for you, read your keys or change these settings. They can use the internet, and the Studio can not check what a command sends there.';
/** Per permission: what the Studio really holds back, and what it can not. Shown beside each choice. */
export const LIMITS = {
  read: `Covers apps connected in the Studio. Apps an agent uses through your Claude account can not ask each time, so with "Ask me first" those tools are switched off. It does not cover files on this computer. ${SHELL}`,
  draft: `Covers apps connected in the Studio. Files agents write in the project folder are not covered. ${SHELL}`,
  send: `Agents have no tool to send email: only you can send a draft. Messages and comments in other connected apps wait for your OK. ${SHELL}`,
  publish: `Covers apps connected in the Studio. ${SHELL}`,
  spend: `Covers paid tools of connected apps, steps that use your ElevenLabs or HeyGen key, and with "Never" also paid AI models. For apps used through your Claude account the Studio asks once for the whole step, not each time. Paid AI models follow the monthly limit. ${SHELL}`,
};
export const OTHER = { label: 'Tools the Studio does not know', text: 'They always wait for your OK. This can not be changed.' };
