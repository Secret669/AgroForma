import os

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "mysql+aiomysql://agroforma:agroforma_dev_password@localhost:3306/agroforma_test",
)
