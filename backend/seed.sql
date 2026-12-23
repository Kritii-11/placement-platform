INSERT INTO students (name, email, branch, cgpa, backlogs, graduation_year, roll_no) VALUES
('Aarav Singh', 'aarav@example.com', 'CSE (Data Science)', 8.4, 0, 2029, '25DS001'),
('Priya Sharma', 'priya@example.com', 'CSE', 7.2, 1, 2028, '24CS045'),
('Rohan Verma', 'rohan@example.com', 'CSE (Data Science)', 9.1, 0, 2027, '23DS012'),
('Sneha Gupta', 'sneha@example.com', 'IT', 7.2, 0, 2028, '24IT030'),
('Ananya Das', 'ananya@example.com', 'CSE', 8.0, 0, 2029, '25CS021');

INSERT INTO companies (name, industry, website) VALUES
('TechNova Solutions', 'IT Services', 'https://technova.example.com'),
('DataMinds Analytics', 'Analytics', 'https://dataminds.example.com'),
('FinEdge Bank', 'Finance', 'https://finedge.example.com'),
('BuildSmart Infra', 'Engineering', 'https://buildsmart.example.com');

INSERT INTO skills (name) VALUES
('Python'), ('SQL'), ('Java'), ('React'),
('Machine Learning'), ('Data Analytics'), ('DSA'), ('JavaScript');

INSERT INTO jobs (company_id, title, job_type, min_cgpa, max_backlogs, package_lpa, stipend_per_month, deadline) VALUES
(1, 'Software Developer Intern', 'Internship', 7.0, 1, NULL, 15000, '2027-01-15'),
(1, 'Backend Developer', 'Job', 7.5, 0, 8.0, NULL, '2027-02-10'),
(2, 'Data Analyst Intern', 'Internship', 7.0, 1, NULL, 12000, '2027-01-20'),
(2, 'ML Engineer', 'Job', 8.0, 0, 12.0, NULL, '2027-03-01'),
(3, 'Business Analyst', 'Job', 7.0, 0, 6.5, NULL, '2027-02-25'),
(4, 'Web Developer Intern', 'Internship', 6.5, 2, NULL, 10000, '2027-01-30');

INSERT INTO student_skills (student_id, skill_id) VALUES
(1, 1), (1, 2), (1, 7), (1, 6),
(2, 3), (2, 8), (2, 4),
(3, 1), (3, 5), (3, 2), (3, 6), (3, 7),
(4, 8), (4, 4),
(5, 1), (5, 2), (5, 3), (5, 7);

INSERT INTO job_skills (job_id, skill_id) VALUES
(1, 3), (1, 7),
(2, 1), (2, 2), (2, 7),
(3, 1), (3, 2), (3, 6),
(4, 1), (4, 5), (4, 2),
(5, 2), (5, 6),
(6, 8), (6, 4);

INSERT INTO applications (student_id, job_id, status) VALUES
(1, 2, 'Selected'),
(1, 3, 'Shortlisted'),
(2, 6, 'Selected'),
(3, 4, 'Selected'),
(3, 3, 'Applied'),
(4, 6, 'Rejected'),
(4, 1, 'Interview'),
(5, 2, 'Interview'),
(5, 1, 'Applied');