// Pages with tabs in their address: /agents, /ai-models, /templates and /settings, each with ?tab=…
export const AGENT_TABS = [['agents', 'Agents'], ['skills', 'Skills'], ['rules', 'Rules']].map(([value, label]) => ({ value, label, href: value === 'agents' ? '/agents' : `/agents?tab=${value}` }));
export const AI_TABS = [['connections', 'Connections'], ['steps', 'Models by step'], ['compare', 'Compare']].map(([value, label]) => ({ value, label, href: value === 'connections' ? '/ai-models' : `/ai-models?tab=${value}` }));
export const TEMPLATE_TABS = [['looks', 'Reel looks'], ['scenes', 'Scenes'], ['yours', 'Your looks']].map(([value, label]) => ({ value, label, href: value === 'looks' ? '/templates' : `/templates?tab=${value}` }));
/** The tab from the address, or the first one when it is missing or unknown. */
export const pickTab = (tabs, value) => (tabs.some((t) => t.value === value) ? value : tabs[0].value);
export const SETTINGS_TABS = [['general', 'General'], ['account', 'Account'], ['workspaces', 'Workspaces'], ['permissions', 'Permissions'], ['spending', 'Spending'], ['notifications', 'Notifications'], ['privacy', 'Privacy']].map(([value, label]) => ({ value, label, href: value === 'general' ? '/settings' : `/settings?tab=${value}` }));
