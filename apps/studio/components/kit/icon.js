import React from 'react';

/** An icon can be a lucide component (icon={Plus}) or a ready element (icon={<Plus />}). */
export const renderIcon = (icon, size) => (!icon ? null : React.isValidElement(icon) ? icon : React.createElement(icon, { size, strokeWidth: 1.75, 'aria-hidden': true }));
