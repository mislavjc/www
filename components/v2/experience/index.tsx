import { experiences } from 'components/@index/experience';

import { Rolodex, type RolodexCard } from './rolodex';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const month = (date: Date) =>
  `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

export const Experience = () => {
  const cards: RolodexCard[] = experiences.map((exp) => ({
    key: `${exp.companyId}-${exp.startDate.getFullYear()}`,
    company: exp.company,
    role: exp.role,
    dates: `${month(exp.startDate)} – ${exp.endDate ? month(exp.endDate) : 'now'}`,
    description: exp.description,
  }));

  return <Rolodex cards={cards} />;
};
