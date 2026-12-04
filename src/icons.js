import chevron from 'lucide-static/icons/chevron-down.svg?raw';
import next from 'lucide-static/icons/step-forward.svg?raw';
import pause from 'lucide-static/icons/pause.svg?raw';
import play from 'lucide-static/icons/play.svg?raw';
import previous from 'lucide-static/icons/step-back.svg?raw';
import replay from 'lucide-static/icons/rotate-ccw.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import speaker from 'lucide-static/icons/volume-2.svg?raw';
import stop from 'lucide-static/icons/square.svg?raw';
import times from 'lucide-static/icons/x.svg?raw';

const icons = { chevron, next, pause, play, previous, replay, search, speaker, stop, times };

export function setIcon(element, icon, label) {
  element.innerHTML = icons[icon].replace('<svg', '<svg aria-hidden="true" focusable="false"');
  if (label) element.append(document.createTextNode(label));
}
