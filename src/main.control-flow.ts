import Deltakit from './index';
import { CONTROL_FLOW_FIXTURES } from './control-flow/fixtures';

// Dev page for the control-flow view: pick a sample payload from the dropdown.
const deltakit = new Deltakit('app');
const select = document.getElementById('fixture') as HTMLSelectElement;
const names = Object.keys(CONTROL_FLOW_FIXTURES);
for (const name of names) select.add(new Option(name, name));

const initial = new URLSearchParams(location.search).get('fixture') ?? names[0];
select.value = names.includes(initial) ? initial : names[0];
const show = () => deltakit.render(CONTROL_FLOW_FIXTURES[select.value]);
select.addEventListener('change', show);
show();
