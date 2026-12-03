import {
  MessageCircleHeart,
} from 'lucide-react'

import {
  registerModule,
} from '../../core/modules/registry'

import {
  registerWidget,
} from '../../core/widgets'

import {
  registerWidgetComponent,
} from '../../components/widgets/WidgetComponentRegistry'

import {
  FeelingWidget,
} from './FeelingWidget'


registerModule({
  id: 'feeling',
  name: 'Ressenti',
  description: 'État subjectif quotidien de l’athlète',
  enabled: true,
})

registerWidget({
  id: 'feeling',
  moduleId: 'feeling',
  title: 'Ressenti',
  description: 'Énergie, confort et disponibilité',
  status: 'success',
  accent: 'secondary',
  icon: MessageCircleHeart,
  enabled: true,
})

registerWidgetComponent(
  'feeling',
  FeelingWidget,
)
