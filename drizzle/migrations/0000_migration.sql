create type public.app_role as enum ('admin', 'faculty', 'student');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own role read" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), coalesce(new.email, ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.faculty (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,
  name text not null,
  email text not null,
  employee_id text not null,
  department text not null,
  designation text not null,
  created_at timestamptz not null default now()
);
create table public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,
  name text not null,
  email text not null,
  roll_no text not null,
  department text not null,
  year text not null,
  created_at date not null default current_date
);
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  department text not null,
  credits integer not null default 3,
  faculty_id uuid references public.faculty(id) on delete set null
);
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  date date not null,
  status text not null check (status in ('Present', 'Absent', 'Late')),
  unique (student_id, course_id, date)
);
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  category text not null,
  date date not null default current_date,
  author text not null,
  created_by uuid
);

grant select, insert, update, delete on public.faculty, public.students, public.courses, public.attendance, public.announcements to authenticated;
grant all on public.faculty, public.students, public.courses, public.attendance, public.announcements to service_role;
alter table public.faculty enable row level security;
alter table public.students enable row level security;
alter table public.courses enable row level security;
alter table public.attendance enable row level security;
alter table public.announcements enable row level security;

create or replace function public.my_student_id()
returns uuid language sql stable security definer set search_path = public
as $$ select id from public.students where user_id = auth.uid() limit 1 $$;
create or replace function public.my_student_department()
returns text language sql stable security definer set search_path = public
as $$ select department from public.students where user_id = auth.uid() limit 1 $$;

-- admin: everything
create policy "admin all faculty" on public.faculty for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "admin all students" on public.students for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "admin all courses" on public.courses for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "admin all attendance" on public.attendance for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "admin all announcements" on public.announcements for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- faculty: read records, manage attendance and announcements
create policy "faculty read faculty" on public.faculty for select to authenticated using (public.has_role(auth.uid(), 'faculty'));
create policy "faculty read students" on public.students for select to authenticated using (public.has_role(auth.uid(), 'faculty'));
create policy "faculty read courses" on public.courses for select to authenticated using (public.has_role(auth.uid(), 'faculty'));
create policy "faculty manage attendance" on public.attendance for all to authenticated using (public.has_role(auth.uid(), 'faculty')) with check (public.has_role(auth.uid(), 'faculty'));
create policy "faculty manage announcements" on public.announcements for all to authenticated using (public.has_role(auth.uid(), 'faculty')) with check (public.has_role(auth.uid(), 'faculty'));

-- students: own data only
create policy "student read self" on public.students for select to authenticated using (user_id = auth.uid());
create policy "student read dept courses" on public.courses for select to authenticated using (department = public.my_student_department());
create policy "student read own attendance" on public.attendance for select to authenticated using (student_id = public.my_student_id());
create policy "everyone reads announcements" on public.announcements for select to authenticated using (true);

-- sample data
insert into public.faculty (id, name, email, employee_id, department, designation) values
 ('11111111-0000-0000-0000-000000000001','Dr. Kavita Rao','kavita@campus.edu','EMP100','Computer Science','Professor'),
 ('11111111-0000-0000-0000-000000000002','Dr. Sameer Khan','sameer@campus.edu','EMP101','Electronics','Associate Professor'),
 ('11111111-0000-0000-0000-000000000003','Prof. Leela Menon','leela@campus.edu','EMP102','Mechanical','Assistant Professor'),
 ('11111111-0000-0000-0000-000000000004','Dr. Rajiv Bose','rajiv@campus.edu','EMP103','Business','Professor');
insert into public.students (name, email, roll_no, department, year, created_at)
select n, lower(split_part(n,' ',1)) || '@campus.edu', 'SC' || (2400 + i), (array['Computer Science','Electronics','Mechanical','Business'])[(i % 4) + 1], ((i % 4) + 1)::text, current_date - (i * 3)
from unnest(array['Aarav Sharma','Priya Nair','Rohan Das','Ananya Iyer','Vikram Rao','Sneha Patel','Kabir Mehta','Isha Gupta','Arjun Reddy','Meera Joshi','Dev Malhotra','Tara Sen']) with ordinality as t(n, i0), lateral (select (i0 - 1)::int as i) x;
insert into public.courses (code, name, department, credits, faculty_id) values
 ('CS101','Data Structures','Computer Science',3,'11111111-0000-0000-0000-000000000001'),
 ('EC201','Digital Circuits','Electronics',4,'11111111-0000-0000-0000-000000000002'),
 ('ME110','Thermodynamics','Mechanical',3,'11111111-0000-0000-0000-000000000003'),
 ('BA150','Marketing Basics','Business',4,'11111111-0000-0000-0000-000000000004'),
 ('CS210','Web Development','Computer Science',3,'11111111-0000-0000-0000-000000000001');
insert into public.attendance (student_id, course_id, date, status)
select s.id, c.id, current_date - d, (array['Present','Present','Present','Late','Absent'])[((row_number() over (partition by d order by s.roll_no))::int + d) % 5 + 1]
from public.students s
join public.courses c on c.department = s.department and c.code in ('CS101','EC201','ME110','BA150')
cross join generate_series(0,5) d;
insert into public.announcements (title, content, category, date, author) values
 ('Mid-term exams schedule released','Mid-term exams begin next Monday. Check the notice board for timings.','Academic',current_date - 1,'Exam Cell'),
 ('Annual Tech Fest registrations open','Register your teams for hackathon, robotics and quiz events.','Event',current_date - 3,'Student Council'),
 ('Library hours extended','The central library will stay open until 10 PM during exams.','General',current_date - 5,'Librarian');