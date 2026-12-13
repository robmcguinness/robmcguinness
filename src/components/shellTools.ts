export type TermFile = {
  date: string;
  description: string;
  href: string;
  name: string;
  size: string;
  tags: string[];
  title: string;
};

export type TermData = {
  about: string;
  experience: {
    company: string;
    positions: { from: string; title: string; to: string }[];
  }[];
  files: TermFile[];
  whoami: string;
};

function text(value: string, className = '') {
  const node = document.createElement('div');
  node.className = className;
  node.textContent = value;
  return node;
}

function link(href: string, label: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.textContent = label;
  return anchor;
}

function search(files: TermFile[], query: string) {
  if (!query) {
    return [text('Usage: grep <words>', 'tok-red')];
  }
  const matches = files.filter((file) =>
    [file.title, file.description, ...file.tags].some((value) =>
      value.toLowerCase().includes(query.toLowerCase()),
    ),
  );
  if (matches.length === 0) {
    return [text(`No posts match “${query}”.`)];
  }
  return matches.map((file) => {
    const row = text('');
    row.append(
      link(file.href, file.title),
      text(file.description),
      text(file.tags.join(' · '), 'tok-muted'),
    );
    return row;
  });
}

function tree(files: TermFile[]) {
  const root = text('~/portfolio/');
  const home = text('├── ');
  home.append(link('/', 'index.html'));
  const blog = text('└── ');
  blog.append(link('/blog', 'blog/'));
  const nodes = files.map((file, index) => {
    const row = text(index === files.length - 1 ? '    └── ' : '    ├── ', 'whitespace-pre-wrap');
    row.append(link(file.href, file.name));
    return row;
  });
  return [root, home, blog, ...nodes];
}

function uptime(start: string, today = new Date()) {
  const [month, year] = start.split(' ');
  const firstMonth = [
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
  ].indexOf(month);
  const months = (today.getFullYear() - Number(year)) * 12 + today.getMonth() - firstMonth;
  const parts = [Math.floor(months / 12), months % 12, today.getDate() - 1];
  const duration = parts
    .map((n, i) => `${n} ${['year', 'month', 'day'][i]}${n === 1 ? '' : 's'}`)
    .join(', ');
  return [
    text(duration, 'tok-green'),
    text(`Estimated since ${month} 1, ${year} (first listed role).`, 'tok-muted'),
  ];
}

function manual(data: TermData) {
  const [current] = data.experience;
  const files = text('');
  files.append(link('/', '~/portfolio/'), ' · ', link('/blog', '~/portfolio/blog/'));
  return [
    text('ROB(1)       User Commands       ROB(1)', 'tok-accent'),
    text('NAME', 'tok-green'),
    text(`${data.whoami} — ${current.positions[0].title} at ${current.company}`),
    text('SYNOPSIS', 'tok-green'),
    text('whoami | git log | uptime | grep <words>'),
    text('DESCRIPTION', 'tok-green'),
    text(data.about),
    text('SEE ALSO', 'tok-green'),
    files,
  ];
}

export function runShellTool(command: string, data: TermData, commands: string[]) {
  if (command === 'grep' || command.startsWith('grep ')) {
    return search(data.files, command.slice(4).trim());
  }
  switch (command) {
    case 'history': {
      return commands.map((item, i) => text(`${i + 1}  ${item}`));
    }
    case 'tree': {
      return tree(data.files);
    }
    case 'man rob': {
      return manual(data);
    }
    case 'uptime': {
      const first = data.experience.at(-1)?.positions.at(-1);
      return first ? uptime(first.from) : [text('No jobs listed.')];
    }
    case 'git blame': {
      return [text("It's always DNS.", 'tok-green')];
    }
    case 'sudo su': {
      return [text('Nice try.', 'tok-red')];
    }
    default: {
      return null;
    }
  }
}
