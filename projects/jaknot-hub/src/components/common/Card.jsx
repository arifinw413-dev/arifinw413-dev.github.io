import { classNames } from '../../utils/format';

/** White surface with 1px border + subtle shadow (design system "Level 1"). */
export default function Card({ as: Tag = 'section', className, children, ...rest }) {
  return (
    <Tag
      className={classNames(
        'rounded-lg border border-outline-variant/40 bg-surface-container-lowest shadow-[0_1px_2px_0_rgba(15,23,42,0.05)]',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
