using LoyaltySystem.Admin.Services;

var builder = WebApplication.CreateBuilder(args);

// Load local secrets file (ignored by Git) for API username & password
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

// Add services to the container.
builder.Services.AddControllersWithViews();

// Bind ApiSettings and set up automatic JWT Bearer token handling
builder.Services.Configure<ApiSettings>(builder.Configuration.GetSection("ApiSettings"));
builder.Services.AddMemoryCache();

var apiBaseUrl = builder.Configuration["ApiSettings:BaseUrl"] ?? "https://xcodeappapi.xcode.com.my";

builder.Services.AddHttpClient("JwtTokenClient", client =>
{
    client.BaseAddress = new Uri(apiBaseUrl);
});

builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddTransient<JwtAuthHandler>();

builder.Services.AddHttpClient("LoyaltyApi", client =>
{
    client.BaseAddress = new Uri(apiBaseUrl);
}).AddHttpMessageHandler<JwtAuthHandler>();

builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<MemberService>();
builder.Services.AddScoped<PointService>();
builder.Services.AddScoped<RewardService>();

// Enable session to remember the logged-in admin
builder.Services.AddSession(options =>
{
    options.IdleTimeout = TimeSpan.FromMinutes(30);
    options.Cookie.HttpOnly = true;
    options.Cookie.IsEssential = true;
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseRouting();

app.UseSession();
app.UseAuthorization();

app.MapStaticAssets();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();


app.Run();
